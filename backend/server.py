import asyncio
import csv
import io
import os
import re
import uuid
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

import resend
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field
from supabase import create_client
import trimesh


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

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


def env(name: str, optional: bool = False) -> Optional[str]:
    value = os.environ.get(name)
    if optional:
        return value
    if not value:
        raise RuntimeError("service_not_configured")
    return value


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


def serialize_order(row: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": row.get("id"),
        "orderShortCode": row.get("order_short_code"),
        "createdAt": row.get("created_at"),
        "status": row.get("status"),
        "customerEmail": row.get("customer_email"),
        "customerWhatsapp": row.get("customer_whatsapp"),
        "quantity": row.get("quantity"),
        "material": row.get("material"),
        "infillPercent": row.get("infill_percent"),
        "color": row.get("color"),
        "notes": row.get("notes"),
        "fileOriginalName": row.get("file_original_name"),
        "fileStoragePath": row.get("file_storage_path"),
        "computedDimensionsX": row.get("computed_dimensions_x"),
        "computedDimensionsY": row.get("computed_dimensions_y"),
        "computedDimensionsZ": row.get("computed_dimensions_z"),
        "computedVolume": row.get("computed_volume"),
        "estimatedWeightG": row.get("estimated_weight_g"),
        "estimatedPriceQAR": row.get("estimated_price_qar"),
        "quotedPriceQAR": row.get("quoted_price_qar"),
        "internalNotes": row.get("internal_notes"),
        "lastUpdatedAt": row.get("last_updated_at"),
    }


@lru_cache(maxsize=1)
def get_supabase_clients():
    url = env("SUPABASE_URL")
    anon = env("SUPABASE_ANON_KEY")
    service = env("SUPABASE_SERVICE_ROLE_KEY")
    return create_client(url, anon), create_client(url, service)


def require_supabase_clients():
    try:
        return get_supabase_clients()
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Service temporarily unavailable.") from exc


async def supabase_execute(fn, *args, **kwargs):
    return await asyncio.to_thread(fn, *args, **kwargs)


def get_admin_emails() -> List[str]:
    raw = env("ADMIN_EMAILS", optional=True) or env("ADMIN_EMAIL", optional=True)
    if not raw:
        return []
    return [item.strip().lower() for item in raw.split(",") if item.strip()]


async def ensure_inventory_seed(service_client) -> None:
    records = [
        {"item_type": "material", "item_name": item, "available": True, "updated_at": now_iso()}
        for item in DEFAULT_MATERIALS
    ] + [
        {"item_type": "color", "item_name": item, "available": True, "updated_at": now_iso()}
        for item in DEFAULT_COLORS
    ]
    await supabase_execute(
        service_client.table("inventory").upsert(records, on_conflict="item_type,item_name").execute
    )
    await supabase_execute(service_client.table("inventory").select("item_type").limit(1).execute)


async def fetch_inventory(service_client) -> Dict[str, List[Dict[str, Any]]]:
    await ensure_inventory_seed(service_client)
    response = await supabase_execute(service_client.table("inventory").select("*").order("item_name").execute)
    rows = response.data or []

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


def build_whatsapp_link(order_short_code: str) -> Optional[str]:
    polyform_whatsapp = env("POLYFORM_WHATSAPP", optional=True)
    if not polyform_whatsapp:
        return None
    message = f"Hi POLYFORM, following up on order {order_short_code}."
    encoded = message.replace(" ", "%20")
    return f"https://wa.me/{polyform_whatsapp}?text={encoded}"


async def send_email(params: Dict[str, Any]) -> None:
    await asyncio.to_thread(resend.Emails.send, params)


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)


class AdminOrderUpdateRequest(BaseModel):
    status: Optional[str] = None
    quotedPriceQAR: Optional[float] = None
    internalNotes: Optional[str] = None


class InventoryToggleRequest(BaseModel):
    available: bool


security = HTTPBearer(auto_error=False)
rate_limiter = InMemoryRateLimiter(
    max_requests=int(os.environ.get("QUOTE_RATE_LIMIT_PER_HOUR", "8")),
    window_seconds=3600,
)

app = FastAPI(title="POLYFORM API")
api_router = APIRouter(prefix="/api")


async def get_admin_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> Dict[str, Any]:
    if not credentials:
        raise HTTPException(status_code=401, detail="Missing bearer token")

    token = credentials.credentials
    _, service_client = require_supabase_clients()

    try:
        auth_response = await supabase_execute(service_client.auth.get_user, token)
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Invalid admin token: {exc}") from exc

    user = getattr(auth_response, "user", None)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid admin token")

    email = (getattr(user, "email", "") or "").lower()
    allowed = get_admin_emails()
    if allowed and email not in allowed:
        raise HTTPException(status_code=403, detail="Only configured admin emails can access this dashboard")

    return {"id": getattr(user, "id", ""), "email": email, "token": token}


@api_router.get("/")
async def root():
    return {"message": "POLYFORM API is running"}


@api_router.get("/public/inventory")
async def public_inventory():
    _, service_client = require_supabase_clients()
    inventory = await fetch_inventory(service_client)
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

    _, service_client = require_supabase_clients()
    inventory = await fetch_inventory(service_client)

    material_map = {item["name"]: item["available"] for item in inventory["materials"]}
    color_map = {item["name"]: item["available"] for item in inventory["colors"]}

    if not material_map.get(material, False):
        raise HTTPException(status_code=400, detail="Selected material is currently unavailable")
    if color != "Other/Not sure" and not color_map.get(color, False):
        raise HTTPException(status_code=400, detail="Selected color is currently unavailable")

    order_id = str(uuid.uuid4())
    order_short_code = f"PF-{uuid.uuid4().hex[:7].upper()}"
    filename = safe_filename(file.filename or "model.stl")
    storage_path = f"orders/{order_id}/{filename}"
    bucket_name = env("SUPABASE_STORAGE_BUCKET")

    try:
        await supabase_execute(
            service_client.storage.from_(bucket_name).upload,
            storage_path,
            file_bytes,
            {"content-type": file.content_type or "application/octet-stream", "upsert": False},
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"File upload failed: {exc}") from exc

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

    try:
        await supabase_execute(service_client.table("orders").insert(order_payload).execute)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Order database write failed: {exc}") from exc

    resend_key = env("RESEND_API_KEY", optional=True)
    sender_email = env("SENDER_EMAIL", optional=True)
    admin_notify_email = env("ADMIN_NOTIFICATION_EMAIL", optional=True) or (get_admin_emails()[0] if get_admin_emails() else None)

    if resend_key and sender_email and admin_notify_email:
        resend.api_key = resend_key
        try:
            await send_email(
                {
                    "from": sender_email,
                    "to": [admin_notify_email],
                    "subject": f"New POLYFORM Quote Request · {order_short_code}",
                    "html": (
                        f"<h2>New quote request</h2><p><strong>Order:</strong> {order_short_code}</p>"
                        f"<p><strong>Email:</strong> {customerEmail}</p><p><strong>WhatsApp:</strong> {customerWhatsapp}</p>"
                        f"<p><strong>Material:</strong> {material} · <strong>Infill:</strong> {infillPercent}% · <strong>Qty:</strong> {quantity}</p>"
                    ),
                }
            )
            await send_email(
                {
                    "from": sender_email,
                    "to": [str(customerEmail)],
                    "subject": f"POLYFORM received your request ({order_short_code})",
                    "html": (
                        f"<h2>Thanks for your quote request</h2><p>Your order ID is <strong>{order_short_code}</strong>.</p>"
                        "<p>Our team will contact you shortly on WhatsApp or email with the next steps.</p>"
                    ),
                }
            )
        except Exception:
            pass

    return {
        "orderId": order_id,
        "orderShortCode": order_short_code,
        "status": "NEW",
        "whatsappChatLink": build_whatsapp_link(order_short_code),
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
    anon_client, _ = require_supabase_clients()

    try:
        auth_response = await supabase_execute(
            anon_client.auth.sign_in_with_password,
            {"email": str(payload.email), "password": payload.password},
        )
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Admin login failed: {exc}") from exc

    session = getattr(auth_response, "session", None)
    user = getattr(auth_response, "user", None)
    if not session or not user:
        raise HTTPException(status_code=401, detail="Invalid admin credentials")

    allowed = get_admin_emails()
    user_email = (getattr(user, "email", "") or "").lower()
    if allowed and user_email not in allowed:
        raise HTTPException(status_code=403, detail="This user is not allowed as admin")

    return {
        "accessToken": getattr(session, "access_token", None),
        "refreshToken": getattr(session, "refresh_token", None),
        "user": {"id": getattr(user, "id", None), "email": user_email},
    }


@api_router.get("/admin/me")
async def admin_me(admin_user: Dict[str, Any] = Depends(get_admin_user)):
    return {"email": admin_user["email"], "id": admin_user["id"]}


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
    del admin_user
    _, service_client = require_supabase_clients()

    query = service_client.table("orders").select("*", count="exact")
    if status:
        query = query.eq("status", status)
    if material:
        query = query.eq("material", material)
    if fromDate:
        query = query.gte("created_at", fromDate)
    if toDate:
        query = query.lte("created_at", f"{toDate}T23:59:59+00:00")
    if search:
        safe_search = search.replace(",", " ").strip()
        query = query.or_(
            f"customer_email.ilike.%{safe_search}%,customer_whatsapp.ilike.%{safe_search}%,order_short_code.ilike.%{safe_search}%"
        )

    offset = max(page - 1, 0) * limit
    query = query.order("created_at", desc=True).range(offset, offset + limit - 1)
    response = await supabase_execute(query.execute)

    rows = response.data or []
    total = getattr(response, "count", None) or len(rows)
    return {"items": [serialize_order(row) for row in rows], "total": total, "page": page, "limit": limit}


@api_router.get("/admin/orders/{order_id}")
async def get_order_detail(order_id: str, admin_user: Dict[str, Any] = Depends(get_admin_user)):
    del admin_user
    _, service_client = require_supabase_clients()

    response = await supabase_execute(
        service_client.table("orders").select("*").eq("id", order_id).limit(1).execute
    )
    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Order not found")
    return serialize_order(rows[0])


@api_router.patch("/admin/orders/{order_id}")
async def update_order(
    order_id: str,
    payload: AdminOrderUpdateRequest,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    del admin_user
    _, service_client = require_supabase_clients()

    updates: Dict[str, Any] = {"last_updated_at": now_iso()}

    if payload.status:
        normalized = payload.status.upper()
        if normalized not in ORDER_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid status")
        updates["status"] = normalized
    if payload.quotedPriceQAR is not None:
        updates["quoted_price_qar"] = payload.quotedPriceQAR
    if payload.internalNotes is not None:
        updates["internal_notes"] = payload.internalNotes

    response = await supabase_execute(
        service_client.table("orders").update(updates).eq("id", order_id).select("*").execute
    )
    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Order not found")
    return serialize_order(rows[0])


@api_router.get("/admin/orders/{order_id}/download-url")
async def get_order_download_url(order_id: str, admin_user: Dict[str, Any] = Depends(get_admin_user)):
    del admin_user
    _, service_client = require_supabase_clients()
    bucket_name = env("SUPABASE_STORAGE_BUCKET")

    response = await supabase_execute(
        service_client.table("orders").select("file_storage_path").eq("id", order_id).limit(1).execute
    )
    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Order not found")

    storage_path = rows[0]["file_storage_path"]
    signed = await supabase_execute(service_client.storage.from_(bucket_name).create_signed_url, storage_path, 3600)

    signed_url = signed.get("signedURL") if isinstance(signed, dict) else None
    if not signed_url:
        raise HTTPException(status_code=500, detail="Could not generate signed URL")

    return {"signedUrl": signed_url, "expiresInSeconds": 3600}


@api_router.get("/admin/orders-export.csv")
async def export_orders_csv(
    status: Optional[str] = None,
    material: Optional[str] = None,
    fromDate: Optional[str] = None,
    toDate: Optional[str] = None,
    search: Optional[str] = None,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    del admin_user
    _, service_client = require_supabase_clients()

    query = service_client.table("orders").select("*").order("created_at", desc=True)
    if status:
        query = query.eq("status", status)
    if material:
        query = query.eq("material", material)
    if fromDate:
        query = query.gte("created_at", fromDate)
    if toDate:
        query = query.lte("created_at", f"{toDate}T23:59:59+00:00")
    if search:
        safe_search = search.replace(",", " ").strip()
        query = query.or_(
            f"customer_email.ilike.%{safe_search}%,customer_whatsapp.ilike.%{safe_search}%,order_short_code.ilike.%{safe_search}%"
        )

    response = await supabase_execute(query.limit(5000).execute)
    rows = response.data or []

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
    del admin_user
    _, service_client = require_supabase_clients()
    return await fetch_inventory(service_client)


async def update_inventory_item(item_type: str, item_name: str, available: bool):
    _, service_client = require_supabase_clients()
    await ensure_inventory_seed(service_client)
    response = await supabase_execute(
        service_client.table("inventory")
        .update({"available": available, "updated_at": now_iso()})
        .eq("item_type", item_type)
        .eq("item_name", item_name)
        .select("*")
        .execute
    )
    rows = response.data or []
    if not rows:
        raise HTTPException(status_code=404, detail=f"{item_type} item not found")
    return {"name": rows[0]["item_name"], "available": rows[0]["available"]}


@api_router.patch("/admin/inventory/materials/{material_name}")
async def update_material_toggle(
    material_name: str,
    payload: InventoryToggleRequest,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    del admin_user
    return await update_inventory_item("material", material_name, payload.available)


@api_router.patch("/admin/inventory/colors/{color_name}")
async def update_color_toggle(
    color_name: str,
    payload: InventoryToggleRequest,
    admin_user: Dict[str, Any] = Depends(get_admin_user),
):
    del admin_user
    return await update_inventory_item("color", color_name, payload.available)


@api_router.get("/health")
async def health_check():
    return JSONResponse({"status": "ok", "service": "polyform-api"})


app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)