import asyncio
import csv
import io
import os
import re
import uuid
import secrets
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field
from motor.motor_asyncio import AsyncIOMotorClient
import trimesh

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# Upload directory for 3D files
UPLOAD_DIR = ROOT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

# JWT Configuration
JWT_SECRET = os.environ.get("JWT_SECRET", secrets.token_hex(32))
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_HOURS = 24

ORDER_STATUSES = {
    "NEW",
    "REVIEWING",
    "QUOTED",
    "APPROVED",
    "IN_PRINT",
    "READY",
    "DELIVERED",
    "CANCELED",
}
DEFAULT_MATERIALS = ["PLA", "ASA", "PC", "PA12-CF", "TPU"]
DEFAULT_COLORS = ["White", "Black", "Red", "Blue", "Orange", "Pink", "Other/Not sure"]
ALLOWED_FILE_EXTENSIONS = {"stl", "3mf"}
DENSITY_G_CM3 = {
    "PLA": 1.24,
    "ASA": 1.07,
    "PC": 1.20,
    "PA12-CF": 1.10,
    "TPU": 1.21,
}
MATERIAL_RATE_QAR_PER_KG = {
    "PLA": 80.0,
    "ASA": 100.0,
    "PC": 120.0,
    "PA12-CF": 120.0,
    "TPU": 120.0,
}
HANDLING_FEE_QAR = 15.0
SETUP_FEE_QAR_STANDARD = 15.0
SETUP_FEE_QAR_ADVANCED = 40.0
MARGIN_MULTIPLIER = 1.5
INFILL_BASE_SOLID_RATIO = 0.22


class InMemoryRateLimiter:
    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.events = defaultdict(deque)

    def is_allowed(self, key: str) -> bool:
        now = datetime.now(timezone.utc)
        cutoff = now - timedelta(seconds=self.window_seconds)
        q = self.events[key]

        while q and q[0] < cutoff:
            q.popleft()

        if len(q) >= self.max_requests:
            return False

        q.append(now)
        return True


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def safe_filename(filename: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]", "_", filename)
    return cleaned[:120]


def normalize_length_scale_to_mm(units: Optional[str]) -> float:
    if not units:
        return 1.0

    value = units.lower().strip()
    if value in {"mm", "millimeter", "millimetre"}:
        return 1.0
    if value in {"cm", "centimeter", "centimetre"}:
        return 10.0
    if value in {"m", "meter", "metre"}:
        return 1000.0
    if value in {"in", "inch", "inches"}:
        return 25.4
    if value in {"ft", "foot", "feet"}:
        return 304.8
    return 1.0


def mesh_from_file_bytes(file_bytes: bytes, extension: str) -> trimesh.Trimesh:
    try:
        loaded = trimesh.load(io.BytesIO(file_bytes), file_type=extension)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Unable to parse {extension.upper()} file") from exc

    if isinstance(loaded, trimesh.Trimesh):
        return loaded

    if isinstance(loaded, trimesh.Scene):
        meshes = [
            geometry
            for geometry in loaded.geometry.values()
            if isinstance(geometry, trimesh.Trimesh) and len(geometry.vertices) > 0
        ]
        if not meshes:
            raise HTTPException(status_code=400, detail="No valid mesh geometry found in uploaded file")
        return meshes[0] if len(meshes) == 1 else trimesh.util.concatenate(meshes)

    if isinstance(loaded, list):
        meshes = [mesh for mesh in loaded if isinstance(mesh, trimesh.Trimesh) and len(mesh.vertices) > 0]
        if not meshes:
            raise HTTPException(status_code=400, detail="No valid mesh geometry found in uploaded file")
        return meshes[0] if len(meshes) == 1 else trimesh.util.concatenate(meshes)

    raise HTTPException(status_code=400, detail="Unsupported 3D file content")


def analyze_mesh(file_bytes: bytes, extension: str) -> Dict[str, float]:
    mesh = mesh_from_file_bytes(file_bytes, extension)

    if len(mesh.vertices) == 0:
        raise HTTPException(status_code=400, detail="Empty mesh uploaded")

    scale_to_mm = normalize_length_scale_to_mm(getattr(mesh, "units", None))

    bounds = mesh.bounds
    dimensions = (bounds[1] - bounds[0]) * scale_to_mm

    raw_volume = float(abs(mesh.volume))
    if raw_volume <= 0:
        try:
            raw_volume = float(abs(mesh.convex_hull.volume))
        except Exception:
            raw_volume = 0.0

    if raw_volume <= 0:
        raise HTTPException(status_code=400, detail="Could not compute model volume from this file")

    volume_mm3 = raw_volume * (scale_to_mm ** 3)
    volume_cm3 = volume_mm3 / 1000.0

    return {
        "computedDimensionsX": round(float(dimensions[0]), 3),
        "computedDimensionsY": round(float(dimensions[1]), 3),
        "computedDimensionsZ": round(float(dimensions[2]), 3),
        "computedVolume": round(float(volume_cm3), 2),
    }


def estimate_pricing(volume_cm3: float, material: str, infill_percent: int, quantity: int) -> Dict[str, float]:
    density = DENSITY_G_CM3.get(material, 1.2)
    infill_factor = max(0.0, min(float(infill_percent), 100.0)) / 100.0
    effective_solid_ratio = min(1.0, INFILL_BASE_SOLID_RATIO + ((1.0 - INFILL_BASE_SOLID_RATIO) * infill_factor))
    safe_quantity = max(1, int(quantity))

    estimated_weight_per_part_g = volume_cm3 * density * effective_solid_ratio
    estimated_weight_total_g = estimated_weight_per_part_g * safe_quantity

    material_rate = MATERIAL_RATE_QAR_PER_KG.get(material, 120.0)
    setup_fee = SETUP_FEE_QAR_STANDARD if material in {"PLA", "ASA"} else SETUP_FEE_QAR_ADVANCED

    material_cost = (estimated_weight_total_g / 1000.0) * material_rate
    subtotal = HANDLING_FEE_QAR + setup_fee + material_cost
    estimated_total = subtotal * MARGIN_MULTIPLIER

    return {
        "estimatedWeightG": round(estimated_weight_total_g, 3),
        "estimatedPriceQAR": round(estimated_total, 2),
        "handlingFeeQAR": round(HANDLING_FEE_QAR, 2),
        "setupFeeQAR": round(setup_fee, 2),
        "materialCostQAR": round(material_cost, 2),
        "marginMultiplier": MARGIN_MULTIPLIER,
    }


def serialize_order(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": doc.get("id"),
        "orderShortCode": doc.get("order_short_code"),
        "createdAt": doc.get("created_at"),
        "status": doc.get("status"),
        "customerEmail": doc.get("customer_email"),
        "customerWhatsapp": doc.get("customer_whatsapp"),
        "quantity": doc.get("quantity"),
        "material": doc.get("material"),
        "infillPercent": doc.get("infill_percent"),
        "color": doc.get("color"),
        "notes": doc.get("notes"),
        "fileOriginalName": doc.get("file_original_name"),
        "fileStoragePath": doc.get("file_storage_path"),
        "computedDimensionsX": doc.get("computed_dimensions_x"),
        "computedDimensionsY": doc.get("computed_dimensions_y"),
        "computedDimensionsZ": doc.get("computed_dimensions_z"),
        "computedVolume": doc.get("computed_volume"),
        "estimatedWeightG": doc.get("estimated_weight_g"),
        "estimatedPriceQAR": doc.get("estimated_price_qar"),
        "quotedPriceQAR": doc.get("quoted_price_qar"),
        "internalNotes": doc.get("internal_notes"),
        "lastUpdatedAt": doc.get("last_updated_at"),
    }


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


# JWT Helper Functions
def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRY_HOURS)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)


def verify_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())


# MongoDB Connection
mongo_client: AsyncIOMotorClient = None
db = None


async def get_database():
    global mongo_client, db
    if mongo_client is None:
        mongo_url = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
        db_name = os.environ.get("DB_NAME", "polyform")
        mongo_client = AsyncIOMotorClient(mongo_url)
        db = mongo_client[db_name]
    return db


async def ensure_default_admin():
    """Create default admin user if none exists"""
    database = await get_database()
    admin_count = await database.admins.count_documents({})
    if admin_count == 0:
        default_email = os.environ.get("ADMIN_EMAIL", "admin@polyform.qa")
        default_password = os.environ.get("ADMIN_PASSWORD", "admin123")
        await database.admins.insert_one({
            "email": default_email.lower(),
            "password_hash": hash_password(default_password),
            "created_at": now_iso(),
        })
        print(f"Created default admin user: {default_email}")


async def ensure_inventory_seed():
    """Seed default inventory if empty"""
    database = await get_database()
    inventory_count = await database.inventory.count_documents({})
    if inventory_count == 0:
        records = [
            {"item_type": "material", "item_name": item, "available": True, "updated_at": now_iso()}
            for item in DEFAULT_MATERIALS
        ] + [
            {"item_type": "color", "item_name": item, "available": True, "updated_at": now_iso()}
            for item in DEFAULT_COLORS
        ]
        await database.inventory.insert_many(records)
        print("Seeded default inventory")


async def fetch_inventory() -> Dict[str, List[Dict[str, Any]]]:
    database = await get_database()
    await ensure_inventory_seed()
    
    cursor = database.inventory.find({}, {"_id": 0}).sort("item_name", 1)
    rows = await cursor.to_list(length=100)

    materials = [
        {"name": row["item_name"], "available": row["available"]}
        for row in rows
        if row["item_type"] == "material"
    ]
    colors = [
        {"name": row["item_name"], "available": row["available"]}
        for row in rows
        if row["item_type"] == "color"
    ]

    return {"materials": materials, "colors": colors}


# Pydantic Models
class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)


class AdminOrderUpdateRequest(BaseModel):
    status: Optional[str] = None
    quotedPriceQAR: Optional[float] = None
    internalNotes: Optional[str] = None


class InventoryToggleRequest(BaseModel):
    available: bool


class AdminCreateRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)


# Security
security = HTTPBearer(auto_error=False)
rate_limiter = InMemoryRateLimiter(
    max_requests=int(os.environ.get("QUOTE_RATE_LIMIT_PER_HOUR", "8")),
    window_seconds=3600,
)


async def get_admin_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> Dict[str, Any]:
    if not credentials:
        raise HTTPException(status_code=401, detail="Missing bearer token")

    token = credentials.credentials
    payload = verify_token(token)
    
    email = payload.get("email")
    if not email:
        raise HTTPException(status_code=401, detail="Invalid token payload")
    
    database = await get_database()
    admin = await database.admins.find_one({"email": email.lower()}, {"_id": 0, "password_hash": 0})
    if not admin:
        raise HTTPException(status_code=401, detail="Admin user not found")
    
    return {"email": admin["email"]}


# FastAPI App
app = FastAPI(title="POLYFORM API")
api_router = APIRouter(prefix="/api")


@app.on_event("startup")
async def startup_event():
    await get_database()
    await ensure_default_admin()
    await ensure_inventory_seed()


@api_router.get("/")
async def root():
    return {"message": "POLYFORM API is running"}


@api_router.get("/health")
async def health_check():
    return JSONResponse({"status": "ok", "service": "polyform-api"})


@api_router.get("/public/inventory")
async def public_inventory():
    inventory = await fetch_inventory()
    return inventory


@api_router.post("/public/analyze-model")
async def analyze_model(
    file: UploadFile = File(...),
    quantity: int = Form(1),
    material: str = Form("PLA"),
    infillPercent: int = Form(20),
):
    extension = file.filename.split(".")[-1].lower() if file.filename and "." in file.filename else ""
    if extension not in ALLOWED_FILE_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Only .STL and .3MF files are allowed")

    file_bytes = await file.read()
    max_size_mb = int(os.environ.get("MAX_UPLOAD_MB", "75"))
    max_bytes = max_size_mb * 1024 * 1024
    if len(file_bytes) > max_bytes:
        raise HTTPException(status_code=400, detail=f"File exceeds {max_size_mb}MB limit")

    analysis = analyze_mesh(file_bytes, extension)
    pricing = estimate_pricing(
        volume_cm3=analysis["computedVolume"],
        material=material,
        infill_percent=infillPercent,
        quantity=quantity,
    )

    return {
        "fileName": file.filename,
        **analysis,
        **pricing,
    }


@api_router.post("/public/orders")
async def submit_order(
    request: Request,
    file: UploadFile = File(...),
    quantity: int = Form(...),
    material: str = Form(...),
    infillPercent: int = Form(...),
    color: str = Form(...),
    customerEmail: EmailStr = Form(...),
    customerWhatsapp: str = Form(...),
    notes: Optional[str] = Form(default=""),
    website: Optional[str] = Form(default=""),
):
    if website and website.strip():
        raise HTTPException(status_code=400, detail="Bot protection triggered")

    client_ip = get_client_ip(request)
    if not rate_limiter.is_allowed(client_ip):
        raise HTTPException(status_code=429, detail="Too many quote requests. Please try again in a while.")

    if quantity < 1:
        raise HTTPException(status_code=400, detail="Quantity must be at least 1")
    if infillPercent not in {20, 50, 100}:
        raise HTTPException(status_code=400, detail="Infill must be one of: 20, 50, 100")

    extension = file.filename.split(".")[-1].lower() if file.filename and "." in file.filename else ""
    if extension not in ALLOWED_FILE_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Only .STL and .3MF files are allowed")

    file_bytes = await file.read()
    max_size_mb = int(os.environ.get("MAX_UPLOAD_MB", "75"))
    max_bytes = max_size_mb * 1024 * 1024
    if len(file_bytes) > max_bytes:
        raise HTTPException(status_code=400, detail=f"File exceeds {max_size_mb}MB limit")

    mesh_analysis = analyze_mesh(file_bytes, extension)
    pricing = estimate_pricing(
        volume_cm3=mesh_analysis["computedVolume"],
        material=material,
        infill_percent=infillPercent,
        quantity=quantity,
    )

    inventory = await fetch_inventory()
    material_map = {item["name"]: item["available"] for item in inventory["materials"]}
    color_map = {item["name"]: item["available"] for item in inventory["colors"]}

    if not material_map.get(material, False):
        raise HTTPException(status_code=400, detail="Selected material is currently unavailable")
    if color != "Other/Not sure" and not color_map.get(color, False):
        raise HTTPException(status_code=400, detail="Selected color is currently unavailable")

    order_id = str(uuid.uuid4())
    order_short_code = f"PF-{uuid.uuid4().hex[:7].upper()}"
    filename = safe_filename(file.filename or "model.stl")
    
    # Save file to local storage
    order_dir = UPLOAD_DIR / order_id
    order_dir.mkdir(exist_ok=True)
    file_path = order_dir / filename
    with open(file_path, "wb") as f:
        f.write(file_bytes)
    
    storage_path = f"{order_id}/{filename}"

    order_payload = {
        "id": order_id,
        "order_short_code": order_short_code,
        "created_at": now_iso(),
        "status": "NEW",
        "customer_email": str(customerEmail),
        "customer_whatsapp": customerWhatsapp,
        "quantity": quantity,
        "material": material,
        "infill_percent": infillPercent,
        "color": color,
        "notes": notes,
        "file_original_name": filename,
        "file_storage_path": storage_path,
        "computed_volume": mesh_analysis["computedVolume"],
        "estimated_weight_g": pricing["estimatedWeightG"],
        "estimated_price_qar": pricing["estimatedPriceQAR"],
        "computed_dimensions_x": mesh_analysis["computedDimensionsX"],
        "computed_dimensions_y": mesh_analysis["computedDimensionsY"],
        "computed_dimensions_z": mesh_analysis["computedDimensionsZ"],
        "quoted_price_qar": None,
        "internal_notes": None,
        "last_updated_at": now_iso(),
    }

    database = await get_database()
    await database.orders.insert_one(order_payload)

    return {
        "orderId": order_id,
        "orderShortCode": order_short_code,
        "status": "NEW",
        "estimatedPriceQAR": pricing["estimatedPriceQAR"],
        "estimatedWeightG": pricing["estimatedWeightG"],
        "computedVolume": mesh_analysis["computedVolume"],
        "computedDimensionsX": mesh_analysis["computedDimensionsX"],
        "computedDimensionsY": mesh_analysis["computedDimensionsY"],
        "computedDimensionsZ": mesh_analysis["computedDimensionsZ"],
        "message": "Quote submitted successfully",
    }


@api_router.post("/admin/login")
async def admin_login(payload: AdminLoginRequest):
    database = await get_database()
    admin = await database.admins.find_one({"email": payload.email.lower()})
    
    if not admin:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    if not verify_password(payload.password, admin["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    access_token = create_access_token({"email": admin["email"]})
    
    return {
        "accessToken": access_token,
        "refreshToken": None,
        "user": {"id": str(admin.get("_id", "")), "email": admin["email"]},
    }


@api_router.get("/admin/me")
async def admin_me(admin_user: Dict[str, Any] = Depends(get_admin_user)):
    return {"email": admin_user["email"]}


@api_router.get("/admin/orders")
async def list_orders(
    status: Optional[str] = None,
    material: Optional[str] = None,
    fromDate: Optional[str] = None,
    toDate: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    database = await get_database()
    
    query = {}
    if status:
        query["status"] = status
    if material:
        query["material"] = material
    if fromDate:
        query["created_at"] = {"$gte": fromDate}
    if toDate:
        if "created_at" in query:
            query["created_at"]["$lte"] = f"{toDate}T23:59:59+00:00"
        else:
            query["created_at"] = {"$lte": f"{toDate}T23:59:59+00:00"}
    if search:
        query["$or"] = [
            {"customer_email": {"$regex": search, "$options": "i"}},
            {"customer_whatsapp": {"$regex": search, "$options": "i"}},
            {"order_short_code": {"$regex": search, "$options": "i"}},
        ]

    total = await database.orders.count_documents(query)
    offset = max(page - 1, 0) * limit
    
    cursor = database.orders.find(query, {"_id": 0}).sort("created_at", -1).skip(offset).limit(limit)
    rows = await cursor.to_list(length=limit)

    return {"items": [serialize_order(row) for row in rows], "total": total, "page": page, "limit": limit}


@api_router.get("/admin/orders/{order_id}")
async def get_order_detail(order_id: str, admin_user: Dict[str, Any] = Depends(get_admin_user)):
    database = await get_database()
    order = await database.orders.find_one({"id": order_id}, {"_id": 0})
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    return serialize_order(order)


@api_router.patch("/admin/orders/{order_id}")
async def update_order(
    order_id: str,
    payload: AdminOrderUpdateRequest,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    database = await get_database()
    
    updates = {"last_updated_at": now_iso()}

    if payload.status:
        normalized = payload.status.upper()
        if normalized not in ORDER_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid status")
        updates["status"] = normalized
    if payload.quotedPriceQAR is not None:
        updates["quoted_price_qar"] = payload.quotedPriceQAR
    if payload.internalNotes is not None:
        updates["internal_notes"] = payload.internalNotes

    result = await database.orders.update_one({"id": order_id}, {"$set": updates})
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Order not found")
    
    order = await database.orders.find_one({"id": order_id}, {"_id": 0})
    return serialize_order(order)


@api_router.get("/admin/orders/{order_id}/download-url")
async def get_order_download_url(order_id: str, admin_user: Dict[str, Any] = Depends(get_admin_user)):
    database = await get_database()
    order = await database.orders.find_one({"id": order_id}, {"_id": 0, "file_storage_path": 1})
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    storage_path = order.get("file_storage_path")
    file_path = UPLOAD_DIR / storage_path
    
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    # Return a direct download URL
    return {"signedUrl": f"/api/admin/files/{storage_path}", "expiresInSeconds": 3600}


@api_router.get("/admin/files/{order_id}/{filename}")
async def download_file(order_id: str, filename: str, admin_user: Dict[str, Any] = Depends(get_admin_user)):
    file_path = UPLOAD_DIR / order_id / filename
    
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    
    return FileResponse(
        path=str(file_path),
        filename=filename,
        media_type="application/octet-stream"
    )


@api_router.get("/admin/orders-export.csv")
async def export_orders_csv(
    status: Optional[str] = None,
    material: Optional[str] = None,
    fromDate: Optional[str] = None,
    toDate: Optional[str] = None,
    search: Optional[str] = None,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    database = await get_database()
    
    query = {}
    if status:
        query["status"] = status
    if material:
        query["material"] = material
    if fromDate:
        query["created_at"] = {"$gte": fromDate}
    if toDate:
        if "created_at" in query:
            query["created_at"]["$lte"] = f"{toDate}T23:59:59+00:00"
        else:
            query["created_at"] = {"$lte": f"{toDate}T23:59:59+00:00"}
    if search:
        query["$or"] = [
            {"customer_email": {"$regex": search, "$options": "i"}},
            {"customer_whatsapp": {"$regex": search, "$options": "i"}},
            {"order_short_code": {"$regex": search, "$options": "i"}},
        ]

    cursor = database.orders.find(query, {"_id": 0}).sort("created_at", -1).limit(5000)
    rows = await cursor.to_list(length=5000)

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "Order Code",
            "Created At",
            "Status",
            "Email",
            "WhatsApp",
            "Quantity",
            "Material",
            "Infill %",
            "Color",
            "Quoted Price (QAR)",
            "Estimated Price (QAR)",
            "Estimated Weight (g)",
            "Computed Volume (cm3)",
        ]
    )

    for row in rows:
        writer.writerow(
            [
                row.get("order_short_code"),
                row.get("created_at"),
                row.get("status"),
                row.get("customer_email"),
                row.get("customer_whatsapp"),
                row.get("quantity"),
                row.get("material"),
                row.get("infill_percent"),
                row.get("color"),
                row.get("quoted_price_qar") if row.get("quoted_price_qar") is not None else "",
                row.get("estimated_price_qar") if row.get("estimated_price_qar") is not None else "",
                row.get("estimated_weight_g") if row.get("estimated_weight_g") is not None else "",
                row.get("computed_volume") if row.get("computed_volume") is not None else "",
            ]
        )

    csv_content = buffer.getvalue()
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=polyform-orders.csv"},
    )


@api_router.get("/admin/inventory")
async def admin_inventory(admin_user: Dict[str, Any] = Depends(get_admin_user)):
    return await fetch_inventory()


@api_router.patch("/admin/inventory/materials/{material_name}")
async def update_material_toggle(
    material_name: str,
    payload: InventoryToggleRequest,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    database = await get_database()
    result = await database.inventory.update_one(
        {"item_type": "material", "item_name": material_name},
        {"$set": {"available": payload.available, "updated_at": now_iso()}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Material not found")
    
    return {"name": material_name, "available": payload.available}


@api_router.patch("/admin/inventory/colors/{color_name}")
async def update_color_toggle(
    color_name: str,
    payload: InventoryToggleRequest,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    database = await get_database()
    result = await database.inventory.update_one(
        {"item_type": "color", "item_name": color_name},
        {"$set": {"available": payload.available, "updated_at": now_iso()}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Color not found")
    
    return {"name": color_name, "available": payload.available}


app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
