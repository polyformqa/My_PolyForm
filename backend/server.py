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
import resend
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

# Resend email configuration
resend.api_key = os.environ.get("RESEND_API_KEY", "")
NOTIFICATION_EMAIL = os.environ.get("NOTIFICATION_EMAIL", "")
SENDER_EMAIL = "onboarding@resend.dev"


async def send_quote_notification_email(order: Dict[str, Any]):
    """Send email notification to admin when a new quote is submitted."""
    if not resend.api_key or not NOTIFICATION_EMAIL:
        print("[email] Skipping notification — RESEND_API_KEY or NOTIFICATION_EMAIL not set")
        return

    dims = f'{order.get("computed_dimensions_x", 0):.1f} × {order.get("computed_dimensions_y", 0):.1f} × {order.get("computed_dimensions_z", 0):.1f} mm'
    price = order.get("estimated_price_qar", 0)
    price_str = f"{price:.2f} QAR" if price else "N/A"

    html = f"""
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:20px;">
      <h2 style="color:#1e293b;margin-bottom:16px;">New Quote Request — {order.get('order_short_code','')}</h2>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:8px 0;color:#64748b;">Customer WhatsApp</td><td style="padding:8px 0;font-weight:600;">{order.get('customer_whatsapp','—')}</td></tr>
        <tr><td style="padding:8px 0;color:#64748b;">Customer Email</td><td style="padding:8px 0;">{order.get('customer_email','—') or '—'}</td></tr>
        <tr><td style="padding:8px 0;color:#64748b;">Material</td><td style="padding:8px 0;">{order.get('material','')}</td></tr>
        <tr><td style="padding:8px 0;color:#64748b;">Color</td><td style="padding:8px 0;">{order.get('color','')}</td></tr>
        <tr><td style="padding:8px 0;color:#64748b;">Quantity</td><td style="padding:8px 0;">{order.get('quantity','')}</td></tr>
        <tr><td style="padding:8px 0;color:#64748b;">Dimensions</td><td style="padding:8px 0;">{dims}</td></tr>
        <tr><td style="padding:8px 0;color:#64748b;">Estimated Price</td><td style="padding:8px 0;font-weight:700;color:#F5A623;">{price_str}</td></tr>
        <tr><td style="padding:8px 0;color:#64748b;">File</td><td style="padding:8px 0;">{order.get('file_original_name','')}</td></tr>
        <tr><td style="padding:8px 0;color:#64748b;">Notes</td><td style="padding:8px 0;">{order.get('notes','') or '—'}</td></tr>
      </table>
    </div>
    """

    try:
        await asyncio.to_thread(resend.Emails.send, {
            "from": SENDER_EMAIL,
            "to": [NOTIFICATION_EMAIL],
            "subject": f"New Quote: {order.get('order_short_code','')} — {order.get('material','')} x{order.get('quantity','')}",
            "html": html,
        })
        print(f"[email] Notification sent for {order.get('order_short_code','')}")
    except Exception as exc:
        print(f"[email] Failed to send notification: {exc}")

# JWT Configuration
JWT_SECRET = os.environ.get("JWT_SECRET", secrets.token_hex(32))
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_HOURS = 24

ORDER_STATUSES = [
    "NEW",
    "REVIEWING",
    "QUOTED",
    "APPROVED",
    "IN_PRINT",
    "READY",
    "DELIVERED",
    "CANCELED",
]

# Default materials with pricing
DEFAULT_MATERIALS = [
    {"name": "PLA", "density": 1.24, "price_per_kg": 80.0, "setup_fee": 15.0, "available": True, "description": "Best for prototypes and concept models. Easy to print with clean surface finish.", "best_for": "Visual prototypes, display parts, fit checks"},
    {"name": "ASA", "density": 1.07, "price_per_kg": 100.0, "setup_fee": 15.0, "available": True, "description": "UV and weather resistant for outdoor or high-heat exposure.", "best_for": "Outdoor covers, enclosures, automotive trims"},
    {"name": "PC", "density": 1.20, "price_per_kg": 120.0, "setup_fee": 40.0, "available": True, "description": "Tough engineering plastic with high impact and thermal resistance.", "best_for": "Functional parts, tooling aids, fixtures"},
    {"name": "PA12-CF", "density": 1.10, "price_per_kg": 120.0, "setup_fee": 40.0, "available": True, "description": "Carbon-fiber reinforced nylon for lightweight, high-strength parts.", "best_for": "Brackets, robotics, load-bearing components"},
    {"name": "TPU", "density": 1.21, "price_per_kg": 120.0, "setup_fee": 40.0, "available": True, "description": "Flexible rubber-like material for elastic parts.", "best_for": "Gaskets, seals, grips, bumpers"},
]

# Default colors per material
DEFAULT_MATERIAL_COLORS = {
    "PLA": ["White", "Black", "Red", "Blue", "Orange", "Pink", "Green", "Yellow"],
    "ASA": ["White", "Black", "Gray"],
    "PC": ["Clear", "White", "Black"],
    "PA12-CF": ["Black"],
    "TPU": ["White", "Black", "Clear"],
}

# Default global settings
DEFAULT_SETTINGS = {
    "handling_fee": 15.0,
    "margin_multiplier": 1.5,
    "infill_base_solid_ratio": 0.22,
}

# Maximum print bed dimensions (mm)
MAX_PRINT_X_MM = 305
MAX_PRINT_Y_MM = 320
MAX_PRINT_Z_MM = 325

ALLOWED_FILE_EXTENSIONS = {"stl", "3mf", "obj", "step", "stp"}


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


async def estimate_pricing(volume_cm3: float, material_name: str, infill_percent: int, quantity: int) -> Dict[str, float]:
    database = await get_database()
    
    # Get material info
    material = await database.materials.find_one({"name": material_name}, {"_id": 0})
    if not material:
        raise HTTPException(status_code=400, detail=f"Material {material_name} not found")
    
    # Get global settings
    settings = await database.settings.find_one({"key": "global"}, {"_id": 0})
    if not settings:
        settings = DEFAULT_SETTINGS
    
    density = material.get("density", 1.2)
    price_per_kg = material.get("price_per_kg", 120.0)
    setup_fee = material.get("setup_fee", 15.0)
    handling_fee = settings.get("handling_fee", 15.0)
    margin_multiplier = settings.get("margin_multiplier", 1.5)
    infill_base_solid_ratio = settings.get("infill_base_solid_ratio", 0.22)
    
    infill_factor = max(0.0, min(float(infill_percent), 100.0)) / 100.0
    effective_solid_ratio = min(1.0, infill_base_solid_ratio + ((1.0 - infill_base_solid_ratio) * infill_factor))
    safe_quantity = max(1, int(quantity))

    estimated_weight_per_part_g = volume_cm3 * density * effective_solid_ratio
    estimated_weight_total_g = estimated_weight_per_part_g * safe_quantity

    material_cost = (estimated_weight_total_g / 1000.0) * price_per_kg
    material_cost_with_margin = material_cost * margin_multiplier
    estimated_total = (handling_fee + setup_fee) * safe_quantity + material_cost_with_margin

    return {
        "estimatedWeightG": round(estimated_weight_total_g, 3),
        "estimatedPriceQAR": round(estimated_total, 2),
        "handlingFeeQAR": round(handling_fee * safe_quantity, 2),
        "setupFeeQAR": round(setup_fee * safe_quantity, 2),
        "materialCostQAR": round(material_cost, 2),
        "materialCostWithMarginQAR": round(material_cost_with_margin, 2),
        "marginMultiplier": margin_multiplier,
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


async def ensure_default_settings():
    """Create default global settings if none exists"""
    database = await get_database()
    settings = await database.settings.find_one({"key": "global"})
    if not settings:
        await database.settings.insert_one({
            "key": "global",
            **DEFAULT_SETTINGS,
            "updated_at": now_iso(),
        })
        print("Created default global settings")


async def ensure_default_materials():
    """Seed default materials if empty"""
    database = await get_database()
    material_count = await database.materials.count_documents({})
    if material_count == 0:
        for mat in DEFAULT_MATERIALS:
            colors = DEFAULT_MATERIAL_COLORS.get(mat["name"], [])
            await database.materials.insert_one({
                **mat,
                "colors": [{"name": c, "available": True} for c in colors],
                "created_at": now_iso(),
                "updated_at": now_iso(),
            })
        print("Seeded default materials with colors")
    else:
        # Backfill description/best_for for existing materials that lack them
        for mat in DEFAULT_MATERIALS:
            await database.materials.update_one(
                {"name": mat["name"], "$or": [{"description": {"$exists": False}}, {"description": ""}]},
                {"$set": {"description": mat["description"], "best_for": mat["best_for"], "updated_at": now_iso()}}
            )


async def fetch_inventory() -> Dict[str, Any]:
    """Fetch all materials with their colors for public API"""
    database = await get_database()
    
    cursor = database.materials.find({"available": True}, {"_id": 0}).sort("name", 1)
    materials = await cursor.to_list(length=100)
    
    result = []
    for mat in materials:
        available_colors = [c for c in mat.get("colors", []) if c.get("available", True)]
        result.append({
            "name": mat["name"],
            "available": mat["available"],
            "density": mat.get("density", 1.2),
            "price_per_kg": mat.get("price_per_kg", 120),
            "setup_fee": mat.get("setup_fee", 15),
            "description": mat.get("description", ""),
            "best_for": mat.get("best_for", ""),
            "colors": [{"name": c["name"], "available": c["available"]} for c in available_colors],
        })
    
    return {"materials": result}


async def fetch_full_inventory() -> Dict[str, Any]:
    """Fetch all materials with full details for admin API"""
    database = await get_database()
    
    cursor = database.materials.find({}, {"_id": 0}).sort("name", 1)
    materials = await cursor.to_list(length=100)
    
    settings = await database.settings.find_one({"key": "global"}, {"_id": 0})
    if not settings:
        settings = DEFAULT_SETTINGS
    
    return {
        "materials": materials,
        "settings": {
            "handlingFee": settings.get("handling_fee", 15.0),
            "marginMultiplier": settings.get("margin_multiplier", 1.5),
            "infillBaseSolidRatio": settings.get("infill_base_solid_ratio", 0.22),
        }
    }


# Pydantic Models
class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)


class AdminOrderUpdateRequest(BaseModel):
    status: Optional[str] = None
    quotedPriceQAR: Optional[float] = None
    internalNotes: Optional[str] = None


class MaterialCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    density: float = Field(gt=0, le=10)
    pricePerKg: float = Field(ge=0)
    setupFee: float = Field(ge=0)
    colors: List[str] = Field(default=[])
    description: Optional[str] = Field(default="", max_length=500)
    bestFor: Optional[str] = Field(default="", max_length=200)


class MaterialUpdateRequest(BaseModel):
    density: Optional[float] = Field(default=None, gt=0, le=10)
    pricePerKg: Optional[float] = Field(default=None, ge=0)
    setupFee: Optional[float] = Field(default=None, ge=0)
    available: Optional[bool] = None
    description: Optional[str] = Field(default=None, max_length=500)
    bestFor: Optional[str] = Field(default=None, max_length=200)


class MaterialColorRequest(BaseModel):
    name: str = Field(min_length=1, max_length=50)


class ColorToggleRequest(BaseModel):
    available: bool


class GlobalSettingsUpdateRequest(BaseModel):
    handlingFee: Optional[float] = Field(default=None, ge=0)
    marginMultiplier: Optional[float] = Field(default=None, ge=1, le=20)
    infillBaseSolidRatio: Optional[float] = Field(default=None, ge=0.1, le=1)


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
    await ensure_default_settings()
    await ensure_default_materials()


@api_router.get("/")
async def root():
    return {"message": "POLYFORM API is running"}


@api_router.get("/health")
async def health_check():
    return JSONResponse({"status": "ok", "service": "polyform-api"})


@api_router.get("/public/inventory")
async def public_inventory():
    """Get available materials and their colors for the quote form"""
    inventory = await fetch_inventory()
    return inventory


@api_router.get("/public/settings")
async def public_settings():
    """Get global pricing settings for public quote estimation"""
    database = await get_database()
    settings = await database.settings.find_one({"key": "global"}, {"_id": 0})
    if not settings:
        settings = DEFAULT_SETTINGS
    return {
        "handlingFee": settings.get("handling_fee", 15.0),
        "marginMultiplier": settings.get("margin_multiplier", 1.5),
    }



@api_router.post("/public/analyze-model")
async def analyze_model(
    file: UploadFile = File(...),
    quantity: int = Form(1),
    material: str = Form("PLA"),
    infillPercent: int = Form(20),
):
    extension = file.filename.split(".")[-1].lower() if file.filename and "." in file.filename else ""
    if extension not in ALLOWED_FILE_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Only .STL, .3MF, .OBJ, and .STEP files are allowed")

    file_bytes = await file.read()
    max_size_mb = int(os.environ.get("MAX_UPLOAD_MB", "75"))
    max_bytes = max_size_mb * 1024 * 1024
    if len(file_bytes) > max_bytes:
        raise HTTPException(status_code=400, detail=f"File exceeds {max_size_mb}MB limit")

    # STEP/STP files cannot be analyzed by trimesh
    if extension in {"step", "stp"}:
        return {
            "fileName": file.filename,
            "analysisSupported": False,
            "computedDimensionsX": 0,
            "computedDimensionsY": 0,
            "computedDimensionsZ": 0,
            "computedVolume": 0,
        }

    try:
        analysis = await asyncio.to_thread(analyze_mesh, file_bytes, extension)
    except HTTPException:
        raise
    except Exception as exc:
        print(f"[analyze-model] Unexpected error analyzing {file.filename}: {exc}")
        raise HTTPException(status_code=400, detail="Unable to analyze this file. It may be corrupted or contain unsupported geometry.")

    # Check print bed size limits
    dims = sorted([analysis["computedDimensionsX"], analysis["computedDimensionsY"], analysis["computedDimensionsZ"]])
    limits = sorted([MAX_PRINT_X_MM, MAX_PRINT_Y_MM, MAX_PRINT_Z_MM])
    if dims[0] > limits[0] or dims[1] > limits[1] or dims[2] > limits[2]:
        raise HTTPException(
            status_code=400,
            detail=f"Model dimensions ({analysis['computedDimensionsX']} × {analysis['computedDimensionsY']} × {analysis['computedDimensionsZ']} mm) exceed our maximum print size of {MAX_PRINT_X_MM} × {MAX_PRINT_Y_MM} × {MAX_PRINT_Z_MM} mm.",
        )

    pricing = await estimate_pricing(
        volume_cm3=analysis["computedVolume"],
        material_name=material,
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
    customerEmail: Optional[str] = Form(default=""),
    customerWhatsapp: str = Form(...),
    notes: Optional[str] = Form(default=""),
    website: Optional[str] = Form(default=""),
):
    if website and website.strip():
        raise HTTPException(status_code=400, detail="Bot protection triggered")

    client_ip = get_client_ip(request)
    if not rate_limiter.is_allowed(client_ip):
        raise HTTPException(status_code=429, detail="Too many quote requests. Please try again in a while.")

    # Validate WhatsApp number
    whatsapp_clean = customerWhatsapp.strip().replace(" ", "")
    if len(whatsapp_clean) < 8:
        raise HTTPException(status_code=400, detail="Please enter a valid WhatsApp number")

    if quantity < 1:
        raise HTTPException(status_code=400, detail="Quantity must be at least 1")
    if infillPercent not in {20, 50, 100}:
        raise HTTPException(status_code=400, detail="Infill must be one of: 20, 50, 100")

    extension = file.filename.split(".")[-1].lower() if file.filename and "." in file.filename else ""
    if extension not in ALLOWED_FILE_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Only .STL, .3MF, .OBJ, and .STEP files are allowed")

    file_bytes = await file.read()
    max_size_mb = int(os.environ.get("MAX_UPLOAD_MB", "75"))
    max_bytes = max_size_mb * 1024 * 1024
    if len(file_bytes) > max_bytes:
        raise HTTPException(status_code=400, detail=f"File exceeds {max_size_mb}MB limit")

    # Try to analyze mesh - STEP/STP not supported by trimesh
    mesh_analysis = None
    pricing = None
    if extension not in {"step", "stp"}:
        try:
            mesh_analysis = await asyncio.to_thread(analyze_mesh, file_bytes, extension)
            pricing = await estimate_pricing(
                volume_cm3=mesh_analysis["computedVolume"],
                material_name=material,
                infill_percent=infillPercent,
                quantity=quantity,
            )
        except Exception:
            pass

    if not mesh_analysis:
        mesh_analysis = {"computedVolume": 0, "computedDimensionsX": 0, "computedDimensionsY": 0, "computedDimensionsZ": 0}
    if not pricing:
        pricing = {"estimatedWeightG": 0, "estimatedPriceQAR": 0}

    # Validate material and color
    database = await get_database()
    mat = await database.materials.find_one({"name": material, "available": True})
    if not mat:
        raise HTTPException(status_code=400, detail="Selected material is currently unavailable")
    
    # Check if color is valid for this material
    valid_colors = [c["name"] for c in mat.get("colors", []) if c.get("available", True)]
    if color not in valid_colors and color != "Other/Not sure":
        raise HTTPException(status_code=400, detail=f"Color '{color}' is not available for {material}")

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
        "customer_email": customerEmail.strip() if customerEmail else "",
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

    await database.orders.insert_one(order_payload)

    # Send email notification (fire-and-forget, don't block response)
    asyncio.create_task(send_quote_notification_email(order_payload))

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


@api_router.delete("/admin/orders/{order_id}")
async def delete_order(order_id: str, admin_user: Dict[str, Any] = Depends(get_admin_user)):
    database = await get_database()
    result = await database.orders.delete_one({"id": order_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Order not found")
    # Try to remove uploaded file
    order_dir = UPLOAD_DIR / order_id
    if order_dir.exists():
        import shutil
        shutil.rmtree(order_dir, ignore_errors=True)
    return {"message": "Order deleted"}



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


# =====================
# Inventory Management
# =====================

@api_router.get("/admin/inventory")
async def admin_inventory(admin_user: Dict[str, Any] = Depends(get_admin_user)):
    """Get full inventory with pricing details"""
    return await fetch_full_inventory()


@api_router.get("/admin/settings")
async def get_settings(admin_user: Dict[str, Any] = Depends(get_admin_user)):
    """Get global pricing settings"""
    database = await get_database()
    settings = await database.settings.find_one({"key": "global"}, {"_id": 0})
    if not settings:
        settings = DEFAULT_SETTINGS
    return {
        "handlingFee": settings.get("handling_fee", 15.0),
        "marginMultiplier": settings.get("margin_multiplier", 1.5),
        "infillBaseSolidRatio": settings.get("infill_base_solid_ratio", 0.22),
    }


@api_router.patch("/admin/settings")
async def update_settings(
    payload: GlobalSettingsUpdateRequest,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    """Update global pricing settings"""
    database = await get_database()
    
    updates = {"updated_at": now_iso()}
    if payload.handlingFee is not None:
        updates["handling_fee"] = payload.handlingFee
    if payload.marginMultiplier is not None:
        updates["margin_multiplier"] = payload.marginMultiplier
    if payload.infillBaseSolidRatio is not None:
        updates["infill_base_solid_ratio"] = payload.infillBaseSolidRatio
    
    await database.settings.update_one(
        {"key": "global"},
        {"$set": updates},
        upsert=True
    )
    
    return await get_settings(admin_user)


# =====================
# Material Management
# =====================

@api_router.get("/admin/materials")
async def list_materials(admin_user: Dict[str, Any] = Depends(get_admin_user)):
    """List all materials with their colors and pricing"""
    database = await get_database()
    cursor = database.materials.find({}, {"_id": 0}).sort("name", 1)
    materials = await cursor.to_list(length=100)
    return {"materials": materials}


@api_router.post("/admin/materials")
async def create_material(
    payload: MaterialCreateRequest,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    """Create a new material"""
    database = await get_database()
    
    # Check if material already exists
    existing = await database.materials.find_one({"name": payload.name})
    if existing:
        raise HTTPException(status_code=400, detail=f"Material '{payload.name}' already exists")
    
    material = {
        "name": payload.name,
        "density": payload.density,
        "price_per_kg": payload.pricePerKg,
        "setup_fee": payload.setupFee,
        "available": True,
        "colors": [{"name": c, "available": True} for c in payload.colors],
        "description": payload.description or "",
        "best_for": payload.bestFor or "",
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    
    await database.materials.insert_one(material)
    
    if "_id" in material:
        del material["_id"]
    return material


@api_router.patch("/admin/materials/{material_name}")
async def update_material(
    material_name: str,
    payload: MaterialUpdateRequest,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    """Update material properties (pricing, density, availability, description)"""
    database = await get_database()
    
    updates = {"updated_at": now_iso()}
    if payload.density is not None:
        updates["density"] = payload.density
    if payload.pricePerKg is not None:
        updates["price_per_kg"] = payload.pricePerKg
    if payload.setupFee is not None:
        updates["setup_fee"] = payload.setupFee
    if payload.available is not None:
        updates["available"] = payload.available
    if payload.description is not None:
        updates["description"] = payload.description
    if payload.bestFor is not None:
        updates["best_for"] = payload.bestFor
    
    result = await database.materials.update_one(
        {"name": material_name},
        {"$set": updates}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Material not found")
    
    material = await database.materials.find_one({"name": material_name}, {"_id": 0})
    return material


@api_router.delete("/admin/materials/{material_name}")
async def delete_material(
    material_name: str,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    """Delete a material"""
    database = await get_database()
    
    result = await database.materials.delete_one({"name": material_name})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Material not found")
    
    return {"message": f"Material '{material_name}' deleted"}


# =====================
# Color Management (per material)
# =====================

@api_router.post("/admin/materials/{material_name}/colors")
async def add_color_to_material(
    material_name: str,
    payload: MaterialColorRequest,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    """Add a color to a material"""
    database = await get_database()
    
    material = await database.materials.find_one({"name": material_name})
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")
    
    # Check if color already exists
    existing_colors = [c["name"] for c in material.get("colors", [])]
    if payload.name in existing_colors:
        raise HTTPException(status_code=400, detail=f"Color '{payload.name}' already exists for {material_name}")
    
    await database.materials.update_one(
        {"name": material_name},
        {
            "$push": {"colors": {"name": payload.name, "available": True}},
            "$set": {"updated_at": now_iso()}
        }
    )
    
    material = await database.materials.find_one({"name": material_name}, {"_id": 0})
    return material


@api_router.patch("/admin/materials/{material_name}/colors/{color_name}")
async def update_color_availability(
    material_name: str,
    color_name: str,
    payload: ColorToggleRequest,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    """Toggle color availability for a material"""
    database = await get_database()
    
    result = await database.materials.update_one(
        {"name": material_name, "colors.name": color_name},
        {
            "$set": {
                "colors.$.available": payload.available,
                "updated_at": now_iso()
            }
        }
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Material or color not found")
    
    material = await database.materials.find_one({"name": material_name}, {"_id": 0})
    return material


@api_router.delete("/admin/materials/{material_name}/colors/{color_name}")
async def remove_color_from_material(
    material_name: str,
    color_name: str,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    """Remove a color from a material"""
    database = await get_database()
    
    result = await database.materials.update_one(
        {"name": material_name},
        {
            "$pull": {"colors": {"name": color_name}},
            "$set": {"updated_at": now_iso()}
        }
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Material not found")
    
    material = await database.materials.find_one({"name": material_name}, {"_id": 0})
    return material


# =====================
# Gallery / Portfolio
# =====================

GALLERY_DIR = ROOT_DIR / "uploads" / "gallery"
GALLERY_DIR.mkdir(parents=True, exist_ok=True)


@api_router.get("/public/gallery")
async def public_gallery():
    """Get all gallery items for public display"""
    database = await get_database()
    cursor = database.gallery.find({}, {"_id": 0}).sort("created_at", -1)
    items = await cursor.to_list(length=200)
    return {"items": items}


@api_router.get("/admin/gallery")
async def admin_gallery(admin_user: Dict[str, Any] = Depends(get_admin_user)):
    """Get all gallery items for admin management"""
    database = await get_database()
    cursor = database.gallery.find({}, {"_id": 0}).sort("created_at", -1)
    items = await cursor.to_list(length=200)
    return {"items": items}


@api_router.post("/admin/gallery")
async def create_gallery_item(
    title: str = Form(...),
    image: UploadFile = File(...),
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    """Upload a new gallery item"""
    allowed_image_exts = {"jpg", "jpeg", "png", "webp"}
    ext = image.filename.split(".")[-1].lower() if image.filename and "." in image.filename else ""
    if ext not in allowed_image_exts:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, and WebP images are allowed")

    image_bytes = await image.read()
    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image exceeds 10MB limit")

    item_id = str(uuid.uuid4())
    filename = f"{item_id}.{ext}"
    file_path = GALLERY_DIR / filename
    with open(file_path, "wb") as f:
        f.write(image_bytes)

    database = await get_database()
    item = {
        "id": item_id,
        "title": title.strip(),
        "image_filename": filename,
        "image_url": f"/api/gallery/images/{filename}",
        "created_at": now_iso(),
    }
    await database.gallery.insert_one(item)
    if "_id" in item:
        del item["_id"]
    return item


@api_router.delete("/admin/gallery/{item_id}")
async def delete_gallery_item(
    item_id: str,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    """Delete a gallery item"""
    database = await get_database()
    item = await database.gallery.find_one({"id": item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Gallery item not found")

    # Delete image file
    file_path = GALLERY_DIR / item.get("image_filename", "")
    if file_path.exists():
        file_path.unlink()

    await database.gallery.delete_one({"id": item_id})
    return {"message": "Gallery item deleted"}


@api_router.get("/gallery/images/{filename}")
async def serve_gallery_image(filename: str):
    """Serve a gallery image (public)"""
    safe_name = safe_filename(filename)
    file_path = GALLERY_DIR / safe_name
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Image not found")
    return FileResponse(path=str(file_path), media_type="image/jpeg")


app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
