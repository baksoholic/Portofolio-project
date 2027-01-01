import asyncio
import logging
import os
import re
import uuid
from contextlib import suppress
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import List, Literal, Optional

import requests
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, HTTPException, Query, Request, UploadFile
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from pymongo import ASCENDING, IndexModel, ReturnDocument
from pymongo.errors import DuplicateKeyError
from starlette.concurrency import run_in_threadpool
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

try:
    from backend.local_auth import attach_auth_routes, hash_password, require_user, seed_default_admin
    from backend.seed import seed_if_empty
    from backend.gdrive import is_configured as gdrive_configured, upload_proof_file
except ModuleNotFoundError:
    from local_auth import attach_auth_routes, hash_password, require_user, seed_default_admin
    from seed import seed_if_empty
    from gdrive import is_configured as gdrive_configured, upload_proof_file

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]


def _idx(*fields, unique=False):
    return IndexModel([(f, ASCENDING) for f in fields], name="_".join(fields), unique=unique)


INDEXES = {
    "users": [_idx("user_id", unique=True)],
    "customers": [_idx("id", unique=True)],
    "items": [_idx("id", unique=True), _idx("code", unique=True)],
    "categories": [_idx("id", unique=True)],
    "expenses": [_idx("id", unique=True), _idx("date")],
    "deliveries": [_idx("id", unique=True), _idx("date"), _idx("customer_id", "date"), _idx("invoice_id")],
    "invoices": [_idx("id", unique=True), _idx("customer_id"), _idx("issue_date")],
    "payments": [_idx("id", unique=True), _idx("invoice_id"), _idx("date")],
    "cash": [_idx("id", unique=True), _idx("date", "created_at"), _idx("ref_type", "ref_id")],
    "stock_moves": [_idx("id", unique=True), _idx("date"), _idx("item_id", "date"), _idx("ref_type", "ref_id")],
    "opnames": [_idx("id", unique=True)],
    "messages": [_idx("id", unique=True)],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logging.getLogger(__name__).error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI()
api = APIRouter(prefix="/api")
NOPID = {"_id": 0}


def nid():
    return str(uuid.uuid4())


def now():
    return datetime.now(timezone.utc).isoformat()


async def find(coll, q=None, sort=None, limit=0):
    cur = db[coll].find(q or {}, NOPID)
    if sort:
        cur = cur.sort(sort)
    return await cur.to_list(limit or None)


def date_q(start=None, end=None, field="date"):
    q = {}
    if start:
        q["$gte"] = start
    if end:
        q["$lte"] = end
    return {field: q} if q else {}


# ---------------- Auth & roles ----------------
ROLES = ["admin", "keuangan", "katering", "logistik", "owner", "menunggu"]
DEFAULT_ROLE = "menunggu"
RETIRED_ROLES = {}
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}
PERMS = {
    "admin": {"*"},
    "keuangan": {"dashboard", "master", "customers", "expenses", "deliveries", "invoices", "payments", "cash", "reports", "stock_read", "logistics"},
    "katering": {"master", "expenses", "deliveries"},
    "logistik": {"master", "stock_read", "logistics"},
    "owner": {"dashboard", "master", "expenses", "deliveries", "invoices", "payments", "cash", "reports", "stock_read", "messages_read", "users_read", "readonly"},
    "menunggu": set(),
}
ALL_PERMS = {
    "dashboard", "master", "customers", "expenses", "deliveries",
    "invoices", "payments", "cash", "reports",
    "stock_read", "logistics", "admin_only", "messages_read", "users_read",
}
ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


def _clerk_profile(user_id: str) -> dict:
    admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
    r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10,
                     headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-app"})
    r.raise_for_status()
    data = r.json()
    emails = data.get("email_addresses", [])
    is_admin = any(e["email_address"].lower() in admins and (e.get("verification") or {}).get("status") == "verified" for e in emails)
    name = " ".join(x for x in [data.get("first_name"), data.get("last_name")] if x)
    return {"role": "admin" if is_admin else DEFAULT_ROLE, "email": emails[0]["email_address"] if emails else "", "name": name}


async def current_member(user: dict = Depends(require_user)) -> dict:
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid}, {"_id": 0, "password_hash": 0})
    if member is None:
        raise HTTPException(status_code=401, detail="Akun tidak ditemukan. Silakan masuk kembali.")
    if member.get("env") != ENV:
        await db.users.update_one({"user_id": uid}, {"$set": {"env": ENV}})
    return {**member, "env": ENV, "role": effective_role(member.get("role"))}


def can(role: str, perm: str) -> bool:
    p = PERMS.get(role, set())
    return "*" in p or perm in p


def require_perm(*perms: str):
    async def check(request: Request, member: dict = Depends(current_member)) -> dict:
        if member["role"] == "owner" and request.method in ("POST", "PUT", "PATCH", "DELETE"):
            raise HTTPException(status_code=403, detail="Akses Owner hanya untuk melihat data (read-only)")
        if not any(can(member["role"], p) for p in perms):
            raise HTTPException(status_code=403, detail="Anda tidak memiliki akses untuk fitur ini")
        return member
    return check


ADMIN = require_perm("admin_only")
STAFF = require_perm("master")


@app.on_event("startup")
async def move_retired_roles():
    for old, new in RETIRED_ROLES.items():
        await db.users.update_many({"role": old}, {"$set": {"role": new}})


@api.get("/me")
async def me(member: dict = Depends(current_member)):
    perms = sorted(ALL_PERMS if member["role"] == "admin" else PERMS[member["role"]])
    return {**member, "perms": perms}


@api.get("/users")
async def list_users(admin: dict = Depends(require_perm("admin_only", "users_read"))):
    cur = db.users.find(IN_ENV, {"_id": 0, "password_hash": 0})
    people = await cur.to_list(None)
    allowed_roles = [r for r in ROLES if RANK[r] <= RANK[admin["role"]]] if admin["role"] == "admin" else ROLES
    return {"roles": allowed_roles,
            "users": [{**p, "role": effective_role(p.get("role"))} for p in people]}


class CreateUserIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=3, max_length=150)
    password: str = Field(min_length=6, max_length=200)
    role: str = "katering"


@api.post("/users")
async def create_user(body: CreateUserIn, admin: dict = Depends(ADMIN)):
    email = body.email.strip().lower()
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Role tidak valid atau melebihi hak akses")
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email sudah terdaftar")
    doc = {
        "user_id": nid(),
        "email": email,
        "name": body.name.strip(),
        "role": body.role,
        "env": ENV,
        "password_hash": hash_password(body.password),
        "created_at": now(),
    }
    await db.users.insert_one(dict(doc))
    doc.pop("password_hash", None)
    return doc


class RoleIn(BaseModel):
    role: str


@api.patch("/users/{user_id}/role")
async def set_role(user_id: str, body: RoleIn, admin: dict = Depends(ADMIN)):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Not allowed")
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, NOPID)
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    if (effective_role(target.get("role")) == "admin" and body.role != "admin"
            and await db.users.count_documents({"role": "admin", **IN_ENV}) <= 1):
        raise HTTPException(status_code=409, detail="Minimal harus ada satu admin")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": body.role}})
    return {"user_id": user_id, "role": body.role}


# ---------------- Settings & public ----------------
PUBLIC_FIELDS = ["company_name", "short_name", "tagline", "about", "address", "phone", "whatsapp", "email"]


class BankIn(BaseModel):
    bank: str
    number: str
    holder: str


class SettingsIn(BaseModel):
    company_name: str
    short_name: str = ""
    tagline: str = ""
    about: str = ""
    address: str = ""
    phone: str = ""
    whatsapp: str = ""
    email: str = ""
    npwp: str = ""
    director: str = ""
    bank_accounts: List[BankIn] = []
    pph_rate: float = Field(2.0, ge=0, le=100)
    due_days: int = Field(14, ge=0, le=365)


async def get_settings():
    return await db.settings.find_one({"key": "company"}, NOPID) or {}


@api.get("/public/profile")
async def public_profile():
    s = await get_settings()
    return {k: s.get(k, "") for k in PUBLIC_FIELDS}


class ContactIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    company: str = Field("", max_length=150)
    phone: str = Field(min_length=6, max_length=30)
    portions: str = Field("", max_length=50)
    message: str = Field(min_length=3, max_length=2000)


@api.post("/public/contact")
async def public_contact(body: ContactIn):
    await db.messages.insert_one({"id": nid(), **body.model_dump(), "read": False, "created_at": now()})
    return {"ok": True}


@api.get("/messages")
async def list_messages(_: dict = Depends(require_perm("admin_only", "messages_read"))):
    return await find("messages", sort=[("created_at", -1)], limit=500)


@api.delete("/messages/{mid}")
async def delete_message(mid: str, _: dict = Depends(ADMIN)):
    await db.messages.delete_one({"id": mid})
    return {"ok": True}


@api.get("/settings")
async def read_settings(_: dict = Depends(STAFF)):
    return await get_settings()


@api.put("/settings")
async def update_settings(body: SettingsIn, _: dict = Depends(ADMIN)):
    await db.settings.update_one({"key": "company"}, {"$set": body.model_dump()}, upsert=True)
    return await get_settings()


# ---------------- Master data ----------------
class CategoryIn(BaseModel):
    type: Literal["Belanja Bahan", "Operasional"]
    name: str = Field(min_length=1, max_length=60)


@api.get("/categories")
async def list_categories(_: dict = Depends(STAFF)):
    return await find("categories", sort=[("type", 1), ("name", 1)])


@api.post("/categories")
async def add_category(body: CategoryIn, _: dict = Depends(require_perm("customers"))):
    if await db.categories.find_one({"type": body.type, "name": body.name}):
        raise HTTPException(400, "Sub-kategori sudah ada")
    doc = {"id": nid(), **body.model_dump()}
    await db.categories.insert_one(dict(doc))
    return doc


@api.delete("/categories/{cid}")
async def delete_category(cid: str, _: dict = Depends(require_perm("customers"))):
    await db.categories.delete_one({"id": cid})
    return {"ok": True}


class PackageIn(BaseModel):
    name: str = Field(min_length=1)
    price: int = Field(ge=0)


class CustomerIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    address: str = ""
    pic: str = ""
    phone: str = ""
    location: str = ""
    active: bool = True
    packages: List[PackageIn] = []


@api.get("/customers")
async def list_customers(_: dict = Depends(STAFF)):
    return await find("customers", sort=[("name", 1)])


@api.post("/customers")
async def add_customer(body: CustomerIn, _: dict = Depends(require_perm("customers"))):
    doc = {"id": nid(), **body.model_dump()}
    await db.customers.insert_one(dict(doc))
    return doc


@api.put("/customers/{cid}")
async def update_customer(cid: str, body: CustomerIn, _: dict = Depends(require_perm("customers"))):
    r = await db.customers.update_one({"id": cid}, {"$set": body.model_dump()})
    if not r.matched_count:
        raise HTTPException(404, "Customer tidak ditemukan")
    await db.invoices.update_many({"customer_id": cid}, {"$set": {"customer_name": body.name}})
    return await db.customers.find_one({"id": cid}, NOPID)


@api.delete("/customers/{cid}")
async def delete_customer(cid: str, _: dict = Depends(require_perm("customers"))):
    if await db.deliveries.find_one({"customer_id": cid}):
        raise HTTPException(400, "Customer sudah memiliki data pengiriman. Nonaktifkan saja.")
    await db.customers.delete_one({"id": cid})
    return {"ok": True}


async def stock_map(until=None, before=None):
    match = {}
    if until:
        match["date"] = {"$lte": until}
    if before:
        match["date"] = {"$lt": before}
    rows = await db.stock_moves.aggregate([{"$match": match}, {"$group": {"_id": "$item_id", "s": {"$sum": "$delta"}}}]).to_list(None)
    return {r["_id"]: round(r["s"], 2) for r in rows}


class ItemIn(BaseModel):
    code: str = Field(min_length=1, max_length=20)
    name: str = Field(min_length=1, max_length=100)
    unit: str = Field(min_length=1, max_length=20)
    category: str = ""
    unit_price: int = Field(0, ge=0)


@api.get("/items")
async def list_items(_: dict = Depends(STAFF)):
    items = await find("items", sort=[("code", 1)])
    stock = await stock_map()
    return [{**i, "stock": stock.get(i["id"], 0)} for i in items]


@api.post("/items")
async def add_item(body: ItemIn, _: dict = Depends(require_perm("logistics"))):
    if await db.items.find_one({"code": body.code.upper()}):
        raise HTTPException(400, "Kode barang sudah dipakai")
    doc = {"id": nid(), **body.model_dump(), "code": body.code.upper(), "name": body.name.upper()}
    await db.items.insert_one(dict(doc))
    return doc


@api.put("/items/{iid}")
async def update_item(iid: str, body: ItemIn, _: dict = Depends(require_perm("logistics"))):
    if await db.items.find_one({"code": body.code.upper(), "id": {"$ne": iid}}):
        raise HTTPException(400, "Kode barang sudah dipakai")
    await db.items.update_one({"id": iid}, {"$set": {**body.model_dump(), "code": body.code.upper(), "name": body.name.upper()}})
    return await db.items.find_one({"id": iid}, NOPID)


@api.delete("/items/{iid}")
async def delete_item(iid: str, _: dict = Depends(require_perm("logistics"))):
    if await db.stock_moves.find_one({"item_id": iid}):
        raise HTTPException(400, "Barang sudah memiliki riwayat mutasi stok")
    await db.items.delete_one({"id": iid})
    return {"ok": True}


# ---------------- Expenses ----------------
class ExpenseIn(BaseModel):
    date: date
    main_category: Literal["Belanja Bahan", "Operasional"]
    sub_category: str = Field(min_length=1)
    amount: int = Field(gt=0)
    note: str = ""
    proof_url: str = ""
    to_logistics: bool = False
    item_id: Optional[str] = None
    qty: Optional[float] = None


async def _apply_expense_links(eid: str, body: ExpenseIn, member: dict):
    item = None
    if body.to_logistics:
        if not body.item_id or not body.qty or body.qty <= 0:
            raise HTTPException(400, "Pilih barang logistik dan isi jumlah barang")
        item = await db.items.find_one({"id": body.item_id}, NOPID)
        if not item:
            raise HTTPException(404, "Barang logistik tidak ditemukan")
    await db.cash.delete_many({"ref_type": "expense", "ref_id": eid})
    await db.stock_moves.delete_many({"ref_type": "expense", "ref_id": eid})
    d = body.date.isoformat()
    await db.cash.insert_one({"id": nid(), "date": d, "type": "kredit", "category": "Pengeluaran",
                              "description": f"{body.sub_category} - {body.note or body.main_category}", "amount": body.amount,
                              "ref_type": "expense", "ref_id": eid, "created_at": now()})
    move_id = None
    if body.to_logistics and item:
        move_id = nid()
        await db.stock_moves.insert_one({"id": move_id, "date": d, "item_id": item["id"], "type": "masuk", "qty": body.qty,
                                         "delta": body.qty, "note": f"Pembelian: {body.note or body.sub_category}",
                                         "ref_type": "expense", "ref_id": eid, "created_by": member.get("email", ""),
                                         "created_at": now()})
    return move_id


def _expense_doc(body: ExpenseIn):
    linked = body.to_logistics and body.item_id
    return {"date": body.date.isoformat(), "main_category": body.main_category, "sub_category": body.sub_category,
            "amount": body.amount, "note": body.note, "proof_url": body.proof_url.strip(),
            "item_id": body.item_id if linked else None, "qty": body.qty if linked else None}


MAX_PROOF_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_PROOF_TYPES = {"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"}


@api.get("/expenses/upload-status")
async def expense_upload_status(_: dict = Depends(require_perm("expenses"))):
    return {"gdrive_configured": gdrive_configured()}


@api.post("/expenses/upload-proof")
async def upload_expense_proof(file: UploadFile = File(...), _: dict = Depends(require_perm("expenses"))):
    ctype = (file.content_type or "").lower()
    if ctype and ctype not in ALLOWED_PROOF_TYPES and not ctype.startswith("image/"):
        raise HTTPException(400, "Format file harus berupa gambar (JPG/PNG/WebP/HEIC) atau PDF")
    content = await file.read()
    if not content:
        raise HTTPException(400, "File kosong")
    if len(content) > MAX_PROOF_BYTES:
        raise HTTPException(400, "Ukuran file maksimal 10 MB")
    safe_name = f"bukti_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{file.filename or 'struk.jpg'}"
    return await run_in_threadpool(upload_proof_file, safe_name, content, ctype or "image/jpeg")


@api.get("/expenses")
async def list_expenses(start: Optional[str] = None, end: Optional[str] = None, main: Optional[str] = None,
                        sub: Optional[str] = None, _: dict = Depends(require_perm("expenses"))):
    q = date_q(start, end)
    if main:
        q["main_category"] = main
    if sub:
        q["sub_category"] = sub
    rows = await find("expenses", q, sort=[("date", -1), ("created_at", -1)], limit=3000)
    items = {i["id"]: i for i in await find("items")}
    for r in rows:
        it = items.get(r.get("item_id"))
        r["item_label"] = f"{it['code']} - {it['name']} ({r['qty']:g} {it['unit']})" if it and r.get("qty") else ""
    return rows


@api.post("/expenses")
async def add_expense(body: ExpenseIn, member: dict = Depends(require_perm("expenses"))):
    eid = nid()
    move_id = await _apply_expense_links(eid, body, member)
    doc = {"id": eid, **_expense_doc(body), "move_id": move_id, "created_by": member.get("email", ""), "created_at": now()}
    await db.expenses.insert_one(dict(doc))
    return doc


@api.put("/expenses/{eid}")
async def update_expense(eid: str, body: ExpenseIn, member: dict = Depends(require_perm("expenses"))):
    if not await db.expenses.find_one({"id": eid}):
        raise HTTPException(404, "Data tidak ditemukan")
    move_id = await _apply_expense_links(eid, body, member)
    await db.expenses.update_one({"id": eid}, {"$set": {**_expense_doc(body), "move_id": move_id}})
    return await db.expenses.find_one({"id": eid}, NOPID)


@api.delete("/expenses/{eid}")
async def delete_expense(eid: str, _: dict = Depends(require_perm("expenses"))):
    await db.expenses.delete_one({"id": eid})
    await db.cash.delete_many({"ref_type": "expense", "ref_id": eid})
    await db.stock_moves.delete_many({"ref_type": "expense", "ref_id": eid})
    return {"ok": True}


# ---------------- Deliveries ----------------
class DeliveryIn(BaseModel):
    date: date
    customer_id: str
    package: str = Field(min_length=1)
    qty: int = Field(gt=0)
    price: int = Field(ge=0)
    note: str = ""
    status: Literal["Menunggu", "Tervalidasi"] = "Tervalidasi"


async def _delivery_doc(body: DeliveryIn):
    cust = await db.customers.find_one({"id": body.customer_id}, NOPID)
    if not cust:
        raise HTTPException(404, "Customer tidak ditemukan")
    return {"date": body.date.isoformat(), "customer_id": body.customer_id, "package": body.package, "qty": body.qty,
            "price": body.price, "total": body.qty * body.price, "note": body.note, "status": body.status}


@api.get("/deliveries")
async def list_deliveries(start: Optional[str] = None, end: Optional[str] = None, customer_id: Optional[str] = None,
                          status: Optional[str] = None, _: dict = Depends(require_perm("deliveries"))):
    q = date_q(start, end)
    if customer_id:
        q["customer_id"] = customer_id
    if status:
        q["status"] = status
    rows = await find("deliveries", q, sort=[("date", -1), ("created_at", -1)], limit=3000)
    names = {c["id"]: c["name"] for c in await find("customers")}
    for r in rows:
        r["customer_name"] = names.get(r["customer_id"], "-")
    return rows


@api.post("/deliveries")
async def add_delivery(body: DeliveryIn, member: dict = Depends(require_perm("deliveries"))):
    data = await _delivery_doc(body)
    if member["role"] == "katering":
        data["status"] = "Menunggu"
    doc = {
        "id": nid(),
        **data,
        "invoice_id": None,
        "created_by": member.get("email", ""),
        "created_at": now(),
        "validated_by": member.get("email", "") if data["status"] == "Tervalidasi" else None,
        "validated_at": now() if data["status"] == "Tervalidasi" else None,
    }
    await db.deliveries.insert_one(dict(doc))
    return doc


@api.put("/deliveries/{did}")
async def update_delivery(did: str, body: DeliveryIn, member: dict = Depends(require_perm("deliveries"))):
    cur = await db.deliveries.find_one({"id": did}, NOPID)
    if not cur:
        raise HTTPException(404, "Data tidak ditemukan")
    if cur.get("invoice_id"):
        raise HTTPException(400, "Pengiriman sudah ditagihkan di invoice, tidak bisa diubah")
    can_validate = member["role"] in ("admin", "keuangan")
    if cur.get("status") == "Tervalidasi" and not can_validate:
        raise HTTPException(403, "Pengiriman yang sudah tervalidasi hanya dapat diubah oleh Admin Keuangan atau Super Admin")
    data = await _delivery_doc(body)
    if not can_validate:
        data["status"] = "Menunggu"
    data["updated_by"] = member.get("email", "")
    data["updated_at"] = now()
    if data["status"] == "Tervalidasi" and cur.get("status") != "Tervalidasi":
        data["validated_by"] = member.get("email", "")
        data["validated_at"] = now()
    await db.deliveries.update_one({"id": did}, {"$set": data})
    return await db.deliveries.find_one({"id": did}, NOPID)


@api.delete("/deliveries/{did}")
async def delete_delivery(did: str, member: dict = Depends(require_perm("deliveries"))):
    cur = await db.deliveries.find_one({"id": did}, NOPID)
    if cur and cur.get("invoice_id"):
        raise HTTPException(400, "Pengiriman sudah ditagihkan di invoice, tidak bisa dihapus")
    if cur and cur.get("status") == "Tervalidasi" and member["role"] not in ("admin", "keuangan"):
        raise HTTPException(403, "Pengiriman yang sudah tervalidasi hanya dapat dihapus oleh Admin Keuangan atau Super Admin")
    await db.deliveries.delete_one({"id": did})
    return {"ok": True}


# ---------------- Invoices & payments ----------------
class InvoiceIn(BaseModel):
    customer_id: str
    start: date
    end: date
    issue_date: Optional[date] = None
    pph_enabled: bool = True
    notes: str = ""


async def _uninvoiced(customer_id, start, end):
    q = {"customer_id": customer_id, "invoice_id": None, "status": "Tervalidasi", **date_q(start, end)}
    return await find("deliveries", q, sort=[("date", 1), ("created_at", 1)])


@api.get("/invoices/preview")
async def invoice_preview(customer_id: str, start: str, end: str, _: dict = Depends(require_perm("invoices"))):
    rows = await _uninvoiced(customer_id, start, end)
    pending = await db.deliveries.count_documents({"customer_id": customer_id, "invoice_id": None, "status": "Menunggu", **date_q(start, end)})
    s = await get_settings()
    subtotal = sum(r["total"] for r in rows)
    return {"rows": rows, "count": len(rows), "qty": sum(r["qty"] for r in rows), "subtotal": subtotal,
            "pph_rate": s.get("pph_rate", 2.0), "pending_count": pending}


@api.get("/invoices")
async def list_invoices(customer_id: Optional[str] = None, status: Optional[str] = None,
                        _: dict = Depends(require_perm("invoices", "payments"))):
    q = {}
    if customer_id:
        q["customer_id"] = customer_id
    if status:
        q["status"] = status
    rows = await db.invoices.find(q, {"_id": 0, "delivery_ids": 0}).sort([("issue_date", -1), ("number", -1)]).to_list(2000)
    return rows


@api.post("/invoices")
async def create_invoice(body: InvoiceIn, member: dict = Depends(require_perm("invoices"))):
    if body.end < body.start:
        raise HTTPException(400, "Periode akhir harus setelah periode awal")
    cust = await db.customers.find_one({"id": body.customer_id}, NOPID)
    if not cust:
        raise HTTPException(404, "Customer tidak ditemukan")
    rows = await _uninvoiced(body.customer_id, body.start.isoformat(), body.end.isoformat())
    if not rows:
        raise HTTPException(400, "Tidak ada pengiriman tervalidasi yang belum ditagih pada periode ini")
    s = await get_settings()
    issue = body.issue_date or datetime.now(timezone.utc).date()
    counter = await db.counters.find_one_and_update({"key": f"inv-{issue.strftime('%Y-%m')}"}, {"$inc": {"value": 1}},
                                                    upsert=True, return_document=ReturnDocument.AFTER)
    subtotal = sum(r["total"] for r in rows)
    rate = float(s.get("pph_rate", 2.0)) if body.pph_enabled else 0.0
    pph = round(subtotal * rate / 100)
    iid = nid()
    doc = {"id": iid, "number": f"INV/NCD/{issue.year}/{issue.month:02d}/{counter['value']:03d}", "customer_id": cust["id"],
           "customer_name": cust["name"], "period_start": body.start.isoformat(), "period_end": body.end.isoformat(),
           "issue_date": issue.isoformat(), "due_date": (issue + timedelta(days=int(s.get("due_days", 14)))).isoformat(),
           "delivery_ids": [r["id"] for r in rows], "subtotal": subtotal, "pph_enabled": body.pph_enabled, "pph_rate": rate,
           "pph_amount": pph, "total": subtotal - pph, "paid": 0, "status": "Belum Lunas", "notes": body.notes,
           "created_by": member.get("email", ""), "created_at": now()}
    await db.invoices.insert_one(dict(doc))
    await db.deliveries.update_many({"id": {"$in": doc["delivery_ids"]}, "invoice_id": None}, {"$set": {"invoice_id": iid}})
    doc.pop("delivery_ids")
    return doc


@api.get("/invoices/{iid}")
async def get_invoice(iid: str, _: dict = Depends(require_perm("invoices", "payments"))):
    inv = await db.invoices.find_one({"id": iid}, NOPID)
    if not inv:
        raise HTTPException(404, "Invoice tidak ditemukan")
    inv["rows"] = await find("deliveries", {"invoice_id": iid}, sort=[("date", 1), ("created_at", 1)])
    inv["customer"] = await db.customers.find_one({"id": inv["customer_id"]}, NOPID)
    inv["payments"] = await find("payments", {"invoice_id": iid}, sort=[("date", 1)])
    inv["company"] = await get_settings()
    inv.pop("delivery_ids", None)
    return inv


@api.delete("/invoices/{iid}")
async def delete_invoice(iid: str, _: dict = Depends(require_perm("invoices"))):
    if await db.payments.find_one({"invoice_id": iid}):
        raise HTTPException(400, "Invoice sudah memiliki pembayaran. Hapus pembayaran terlebih dahulu.")
    await db.deliveries.update_many({"invoice_id": iid}, {"$set": {"invoice_id": None}})
    await db.invoices.delete_one({"id": iid})
    return {"ok": True}


async def refresh_invoice(iid: str):
    inv = await db.invoices.find_one({"id": iid}, NOPID)
    rows = await db.payments.aggregate([{"$match": {"invoice_id": iid}}, {"$group": {"_id": None, "s": {"$sum": "$amount"}}}]).to_list(1)
    paid = rows[0]["s"] if rows else 0
    status = "Lunas" if paid >= inv["total"] else ("Sebagian" if paid > 0 else "Belum Lunas")
    await db.invoices.update_one({"id": iid}, {"$set": {"paid": paid, "status": status}})


class PaymentIn(BaseModel):
    invoice_id: str
    date: date
    amount: int = Field(gt=0)
    method: str = "Transfer"
    note: str = ""


@api.get("/payments")
async def list_payments(start: Optional[str] = None, end: Optional[str] = None, customer_id: Optional[str] = None,
                        _: dict = Depends(require_perm("payments"))):
    q = date_q(start, end)
    if customer_id:
        q["customer_id"] = customer_id
    return await find("payments", q, sort=[("date", -1), ("created_at", -1)], limit=2000)


@api.post("/payments")
async def add_payment(body: PaymentIn, member: dict = Depends(require_perm("payments"))):
    inv = await db.invoices.find_one({"id": body.invoice_id}, NOPID)
    if not inv:
        raise HTTPException(404, "Invoice tidak ditemukan")
    remaining = inv["total"] - inv["paid"]
    if remaining <= 0:
        raise HTTPException(400, "Invoice sudah lunas")
    if body.amount > remaining:
        raise HTTPException(400, f"Nominal melebihi sisa tagihan (Rp {remaining:,})".replace(",", "."))
    pid = nid()
    doc = {"id": pid, "invoice_id": inv["id"], "invoice_number": inv["number"], "customer_id": inv["customer_id"],
           "customer_name": inv["customer_name"], "date": body.date.isoformat(), "amount": body.amount, "method": body.method,
           "note": body.note, "created_by": member.get("email", ""), "created_at": now()}
    await db.payments.insert_one(dict(doc))
    await db.cash.insert_one({"id": nid(), "date": doc["date"], "type": "debit", "category": "Pembayaran Customer",
                              "description": f"Pembayaran {inv['customer_name']} - {inv['number']}", "amount": body.amount,
                              "ref_type": "payment", "ref_id": pid, "created_at": now()})
    await refresh_invoice(inv["id"])
    return doc


@api.delete("/payments/{pid}")
async def delete_payment(pid: str, _: dict = Depends(require_perm("payments"))):
    p = await db.payments.find_one({"id": pid}, NOPID)
    if not p:
        raise HTTPException(404, "Pembayaran tidak ditemukan")
    await db.payments.delete_one({"id": pid})
    await db.cash.delete_many({"ref_type": "payment", "ref_id": pid})
    await refresh_invoice(p["invoice_id"])
    return {"ok": True}


# ---------------- Cash & receivables ----------------
class CashIn(BaseModel):
    date: date
    type: Literal["debit", "kredit"]
    category: str = Field(min_length=1)
    description: str = ""
    amount: int = Field(gt=0)


async def cash_sum(q):
    rows = await db.cash.aggregate([{"$match": q}, {"$group": {"_id": "$type", "s": {"$sum": "$amount"}}}]).to_list(None)
    d = {r["_id"]: r["s"] for r in rows}
    return d.get("debit", 0), d.get("kredit", 0)


@api.get("/cash")
async def cash_book(start: str, end: str, _: dict = Depends(require_perm("cash"))):
    od, ok = await cash_sum({"date": {"$lt": start}})
    opening = od - ok
    rows = await find("cash", date_q(start, end), sort=[("date", 1), ("created_at", 1)], limit=10000)
    bal = opening
    for r in rows:
        bal += r["amount"] if r["type"] == "debit" else -r["amount"]
        r["balance"] = bal
    monthly = await db.cash.aggregate([
        {"$group": {"_id": {"m": {"$substr": ["$date", 0, 7]}, "t": "$type"}, "s": {"$sum": "$amount"}}}]).to_list(None)
    months = {}
    for m in monthly:
        months.setdefault(m["_id"]["m"], {"month": m["_id"]["m"], "debit": 0, "kredit": 0})[m["_id"]["t"]] = m["s"]
    run = 0
    mlist = []
    for k in sorted(months):
        mm = months[k]
        mm["opening"] = run
        run += mm["debit"] - mm["kredit"]
        mm["closing"] = run
        mlist.append(mm)
    return {"opening": opening, "entries": rows, "total_debit": sum(r["amount"] for r in rows if r["type"] == "debit"),
            "total_kredit": sum(r["amount"] for r in rows if r["type"] == "kredit"), "closing": bal, "monthly": mlist}


@api.post("/cash")
async def add_cash(body: CashIn, member: dict = Depends(require_perm("cash"))):
    doc = {"id": nid(), **body.model_dump(), "date": body.date.isoformat(), "ref_type": "manual", "ref_id": None,
           "created_by": member.get("email", ""), "created_at": now()}
    await db.cash.insert_one(dict(doc))
    return doc


@api.delete("/cash/{cid}")
async def delete_cash(cid: str, _: dict = Depends(require_perm("cash"))):
    r = await db.cash.delete_one({"id": cid, "ref_type": "manual"})
    if not r.deleted_count:
        raise HTTPException(400, "Hanya transaksi kas manual yang bisa dihapus di sini")
    return {"ok": True}


@api.get("/receivables")
async def receivables(_: dict = Depends(require_perm("payments", "cash"))):
    custs = await find("customers", sort=[("name", 1)])
    inv = await db.invoices.aggregate([{"$group": {"_id": "$customer_id", "billed": {"$sum": "$total"}, "paid": {"$sum": "$paid"},
                                                   "open": {"$sum": {"$cond": [{"$ne": ["$status", "Lunas"]}, 1, 0]}}}}]).to_list(None)
    un = await db.deliveries.aggregate([{"$match": {"invoice_id": None}},
                                        {"$group": {"_id": "$customer_id", "s": {"$sum": "$total"}}}]).to_list(None)
    im = {r["_id"]: r for r in inv}
    um = {r["_id"]: r["s"] for r in un}
    out = []
    for c in custs:
        r = im.get(c["id"], {})
        billed, paid = r.get("billed", 0), r.get("paid", 0)
        out.append({"customer_id": c["id"], "name": c["name"], "billed": billed, "paid": paid, "outstanding": billed - paid,
                    "open_invoices": r.get("open", 0), "uninvoiced": um.get(c["id"], 0)})
    return out


@api.get("/receivables/{cid}")
async def receivable_card(cid: str, _: dict = Depends(require_perm("payments", "cash"))):
    cust = await db.customers.find_one({"id": cid}, NOPID)
    if not cust:
        raise HTTPException(404, "Customer tidak ditemukan")
    entries = []
    for i in await find("invoices", {"customer_id": cid}):
        entries.append({"date": i["issue_date"], "ref": i["number"], "description": f"Invoice periode {i['period_start']} s/d {i['period_end']}",
                        "debit": i["total"], "kredit": 0, "k": 0})
    for p in await find("payments", {"customer_id": cid}):
        entries.append({"date": p["date"], "ref": p["invoice_number"], "description": f"Pembayaran ({p['method']})",
                        "debit": 0, "kredit": p["amount"], "k": 1})
    entries.sort(key=lambda e: (e["date"], e["k"]))
    bal = 0
    for e in entries:
        bal += e["debit"] - e["kredit"]
        e["balance"] = bal
    return {"customer": cust, "entries": entries, "outstanding": bal}


# ---------------- Reports ----------------
def _detect_shift(package: str, note: str) -> str:
    txt = f"{package or ''} {note or ''}".lower()
    if re.search(r"(?:shift\s*(?:3|iii)|\bs3\b|\biii\b)", txt):
        return "3"
    if re.search(r"(?:shift\s*(?:2|ii)|\bs2\b|\bii\b|malam)", txt):
        return "2"
    return "1"


@api.get("/reports/recap")
async def recap(start: str, end: str, customer_id: Optional[str] = None, _: dict = Depends(require_perm("reports", "invoices"))):
    q = date_q(start, end)
    if customer_id:
        q["customer_id"] = customer_id
    rows = await find("deliveries", q, sort=[("date", 1), ("created_at", 1)], limit=10000)
    names = {c["id"]: c["name"] for c in await find("customers")}
    by_pkg, by_note, by_cust, daily, shift_by_date = {}, {}, {}, {}, {}
    prices = set()
    for r in rows:
        r["customer_name"] = names.get(r["customer_id"], "-")
        sh = _detect_shift(r.get("package", ""), r.get("note", ""))
        r["shift"] = sh
        if r.get("price"):
            prices.add(r["price"])
        for bucket, key in ((by_pkg, r["package"]), (by_note, r["note"] or "-"), (by_cust, r["customer_name"])):
            b = bucket.setdefault(key, {"name": key, "qty": 0, "total": 0, "count": 0})
            b["qty"] += r["qty"]
            b["total"] += r["total"]
            b["count"] += 1
        dd = daily.setdefault(r["date"], {"date": r["date"], "qty": 0, "total": 0})
        dd["qty"] += r["qty"]
        dd["total"] += r["total"]
        sd = shift_by_date.setdefault(r["date"], {"date": r["date"], "shift1": 0, "shift2": 0, "shift3": 0, "total_qty": 0, "total_amount": 0})
        sd[f"shift{sh}"] += r["qty"]
        sd["total_qty"] += r["qty"]
        sd["total_amount"] += r["total"]

    daily_shifts = []
    try:
        d0 = date.fromisoformat(start)
        d1 = date.fromisoformat(end)
        span = (d1 - d0).days
        if 0 <= span <= 120:
            cur = d0
            while cur <= d1:
                ds = cur.isoformat()
                daily_shifts.append(shift_by_date.get(ds, {"date": ds, "shift1": 0, "shift2": 0, "shift3": 0, "total_qty": 0, "total_amount": 0}))
                cur += timedelta(days=1)
        else:
            daily_shifts = [shift_by_date[k] for k in sorted(shift_by_date)]
    except ValueError:
        daily_shifts = [shift_by_date[k] for k in sorted(shift_by_date)]

    s1 = sum(x["shift1"] for x in daily_shifts)
    s2 = sum(x["shift2"] for x in daily_shifts)
    s3 = sum(x["shift3"] for x in daily_shifts)
    total_qty = sum(r["qty"] for r in rows)
    total_amt = sum(r["total"] for r in rows)
    invoiced = sum(r["total"] for r in rows if r.get("invoice_id"))
    unit_price = next(iter(prices)) if len(prices) == 1 else (round(total_amt / total_qty) if total_qty else 0)
    return {
        "rows": rows,
        "by_package": list(by_pkg.values()),
        "by_note": list(by_note.values()),
        "by_customer": list(by_cust.values()),
        "daily": list(daily.values()),
        "daily_shifts": daily_shifts,
        "shift_totals": {
            "shift1": s1,
            "shift2": s2,
            "shift3": s3,
            "total_qty": total_qty,
            "total_amount": total_amt,
            "unit_price": unit_price,
            "single_price": len(prices) == 1,
        },
        "total_qty": total_qty,
        "total": total_amt,
        "invoiced": invoiced,
        "uninvoiced": total_amt - invoiced,
    }


async def _group_sum(coll, q, key, field):
    rows = await db[coll].aggregate([{"$match": q}, {"$group": {"_id": f"${key}", "s": {"$sum": f"${field}"}}},
                                     {"$sort": {"s": -1}}]).to_list(None)
    return [{"name": r["_id"], "total": r["s"]} for r in rows]


async def _item_avg_costs(date_filter=None, main_category=None):
    q = {"item_id": {"$ne": None}, "qty": {"$gt": 0}}
    if main_category:
        q["main_category"] = main_category
    if date_filter:
        q.update(date_filter)
    rows = await db.expenses.aggregate([
        {"$match": q},
        {"$group": {"_id": "$item_id", "amt": {"$sum": "$amount"}, "qty": {"$sum": "$qty"}}},
    ]).to_list(None)
    return {r["_id"]: round(r["amt"] / r["qty"]) for r in rows if r["qty"] > 0}


async def _latest_opname_map(date_filter):
    op = await db.opnames.find_one(date_filter, NOPID, sort=[("date", -1), ("created_at", -1)])
    if not op:
        return None, {}
    return op.get("date"), {ln["item_id"]: float(ln["physical"]) for ln in op.get("lines", [])}


async def _stock_valuation_pair(start: str, end: str):
    items = await find("items", sort=[("code", 1)])
    sys_open = await stock_map(before=start)
    sys_close = await stock_map(until=end)

    # Prioritaskan input manual Stock Opname untuk Laba & Rugi
    open_op_date, open_op_map = await _latest_opname_map({"date": {"$lt": start}})
    close_op_date, close_op_map = await _latest_opname_map({"date": {"$gte": start, "$lte": end}})
    if not close_op_date:
        close_op_date, close_op_map = await _latest_opname_map({"date": {"$lte": end}})

    # Track which items are strictly Operational (e.g. Gas LPG) so they don't mix into Belanja Bahan HPP
    mat_ids = set(await db.expenses.distinct("item_id", {"item_id": {"$ne": None}, "main_category": "Belanja Bahan"}))
    ops_ids = set(await db.expenses.distinct("item_id", {"item_id": {"$ne": None}, "main_category": "Operasional"}))

    avg_open = await _item_avg_costs({"date": {"$lt": start}}, "Belanja Bahan")
    avg_close = await _item_avg_costs({"date": {"$lte": end}}, "Belanja Bahan")
    avg_all = await _item_avg_costs(None, "Belanja Bahan")

    details = []
    open_total = 0
    close_total = 0
    unpriced = 0
    for it in items:
        iid = it["id"]
        if iid in ops_ids and iid not in mat_ids:
            continue
        if iid in open_op_map:
            oq, o_qty_src = open_op_map[iid], f"opname {open_op_date}"
        else:
            oq, o_qty_src = sys_open.get(iid, 0), "sistem"
        if iid in close_op_map:
            cq, c_qty_src = close_op_map[iid], f"opname {close_op_date}"
        else:
            cq, c_qty_src = sys_close.get(iid, 0), "sistem"

        master_price = int(it.get("unit_price") or 0)

        if iid in avg_open:
            oc, osrc = avg_open[iid], "rata-rata belanja"
        elif iid in avg_all:
            oc, osrc = avg_all[iid], "rata-rata belanja"
        elif master_price > 0:
            oc, osrc = master_price, "harga master"
        else:
            oc, osrc = 0, "belum ada harga"

        if iid in avg_close:
            cc, csrc = avg_close[iid], "rata-rata belanja"
        elif iid in avg_all:
            cc, csrc = avg_all[iid], "rata-rata belanja"
        elif master_price > 0:
            cc, csrc = master_price, "harga master"
        else:
            cc, csrc = 0, "belum ada harga"

        ov = round(oq * oc)
        cv = round(cq * cc)
        open_total += ov
        close_total += cv
        if (oq != 0 and oc == 0) or (cq != 0 and cc == 0):
            unpriced += 1
        if oq != 0 or cq != 0:
            details.append({
                "item_id": iid,
                "code": it["code"],
                "name": it["name"],
                "unit": it["unit"],
                "opening_qty": oq,
                "opening_cost": oc,
                "opening_value": ov,
                "opening_qty_source": o_qty_src,
                "closing_qty": cq,
                "closing_cost": cc,
                "closing_value": cv,
                "closing_qty_source": c_qty_src,
                "price_source": csrc if cq != 0 else osrc,
            })
    opening_source = {"type": "opname", "date": open_op_date} if open_op_date else {"type": "system", "date": None}
    closing_source = {"type": "opname", "date": close_op_date} if close_op_date else {"type": "system", "date": None}
    return open_total, close_total, details, unpriced, opening_source, closing_source


async def _opname_variance_report(start: Optional[str] = None, end: Optional[str] = None):
    q = date_q(start, end)
    opnames = await find("opnames", q, sort=[("date", 1), ("created_at", 1)])
    items_map = {i["id"]: i for i in await find("items")}
    mat_ids = set(await db.expenses.distinct("item_id", {"item_id": {"$ne": None}, "main_category": "Belanja Bahan"}))
    ops_ids = set(await db.expenses.distinct("item_id", {"item_id": {"$ne": None}, "main_category": "Operasional"}))
    avg_all = await _item_avg_costs(None, None)
    avg_cache = {}

    monthly_map = {}
    rows = []
    tot_short = 0
    tot_over = 0

    for op in opnames:
        od = op["date"]
        period = op.get("period") or od[:7]
        if od not in avg_cache:
            avg_cache[od] = await _item_avg_costs({"date": {"$lte": od}}, None)
        avg_at = avg_cache[od]
        mb = monthly_map.setdefault(period, {
            "period": period,
            "opname_count": 0,
            "opname_dates": [],
            "shortage_value": 0,
            "overage_value": 0,
            "net_diff_value": 0,
            "items_with_diff": 0,
            "by_reason": {},
        })
        mb["opname_count"] += 1
        if od not in mb["opname_dates"]:
            mb["opname_dates"].append(od)

        for ln in op.get("lines", []):
            diff = round(float(ln.get("diff", 0)), 2)
            if diff == 0:
                continue
            iid = ln.get("item_id")
            it = items_map.get(iid, {})
            master_price = int(it.get("unit_price") or 0)
            unit_cost = avg_at.get(iid) or avg_all.get(iid) or master_price
            diff_val = round(diff * unit_cost)
            reason = (ln.get("reason") or "").strip() or "Tanpa alasan"
            is_ops_only = (iid in ops_ids and iid not in mat_ids)

            mb["items_with_diff"] += 1
            if diff_val < 0:
                mb["shortage_value"] += abs(diff_val)
                tot_short += abs(diff_val)
            else:
                mb["overage_value"] += diff_val
                tot_over += diff_val
            mb["net_diff_value"] = mb["overage_value"] - mb["shortage_value"]
            mb["by_reason"][reason] = mb["by_reason"].get(reason, 0) + diff_val

            rows.append({
                "opname_id": op["id"],
                "date": od,
                "period": period,
                "item_id": iid,
                "code": ln.get("code", it.get("code", "-")),
                "name": ln.get("name", it.get("name", "-")),
                "unit": ln.get("unit", it.get("unit", "")),
                "category_type": "Operasional" if is_ops_only else "Bahan",
                "system": ln.get("system", 0),
                "physical": ln.get("physical", 0),
                "diff": diff,
                "unit_cost": unit_cost,
                "diff_value": diff_val,
                "reason": reason,
            })

    monthly = []
    for p in sorted(monthly_map.keys()):
        mb = monthly_map[p]
        mb["by_reason_list"] = [{"reason": k, "value": v} for k, v in sorted(mb["by_reason"].items(), key=lambda x: x[1])]
        monthly.append(mb)

    return {
        "monthly": monthly,
        "rows": sorted(rows, key=lambda r: (r["date"], r["diff_value"])),
        "totals": {
            "opname_count": len(opnames),
            "shortage_value": tot_short,
            "overage_value": tot_over,
            "net_diff_value": tot_over - tot_short,
            "items_with_diff": len(rows),
        },
    }


@api.get("/reports/pnl")
async def pnl(start: str, end: str, _: dict = Depends(require_perm("reports"))):
    dq = date_q(start, end)
    sales = await _group_sum("deliveries", dq, "customer_id", "total")
    names = {c["id"]: c["name"] for c in await find("customers")}
    for s in sales:
        s["name"] = names.get(s["name"], "-")
    other = await _group_sum("cash", {**dq, "type": "debit", "category": "Pendapatan Lain-lain"}, "description", "amount")
    hpp = await _group_sum("expenses", {**dq, "main_category": "Belanja Bahan"}, "sub_category", "amount")
    ops = await _group_sum("expenses", {**dq, "main_category": "Operasional"}, "sub_category", "amount")
    opening_stock, closing_stock, stock_items, unpriced_count, opening_source, closing_source = await _stock_valuation_pair(start, end)
    opname_var = await _opname_variance_report(start, end)
    ts, to = sum(x["total"] for x in sales), sum(x["total"] for x in other)
    revenue = ts + to
    total_purchases = sum(x["total"] for x in hpp)
    available_goods = opening_stock + total_purchases
    th = available_goods - closing_stock
    top = sum(x["total"] for x in ops)
    gross = revenue - th
    net = gross - top
    return {"start": start, "end": end, "sales": sales, "other_income": other, "total_sales": ts, "total_other": to,
            "revenue": revenue, "opening_stock": opening_stock, "opening_source": opening_source,
            "hpp": hpp, "total_purchases": total_purchases,
            "available_goods": available_goods, "closing_stock": closing_stock, "closing_source": closing_source,
            "total_hpp": th, "stock_items": stock_items, "unpriced_count": unpriced_count,
            "opname_variance": opname_var["totals"],
            "gross_profit": gross, "operational": ops, "total_operational": top,
            "net_profit": net, "gross_margin": round(gross / revenue * 100, 2) if revenue else 0,
            "net_margin": round(net / revenue * 100, 2) if revenue else 0}


MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]


@api.get("/dashboard")
async def dashboard(_: dict = Depends(require_perm("dashboard"))):
    today = datetime.now(timezone.utc).date()
    ms = today.replace(day=1).isoformat()
    me_ = today.isoformat()

    async def total(coll, q, field):
        r = await db[coll].aggregate([{"$match": q}, {"$group": {"_id": None, "s": {"$sum": f"${field}"}}}]).to_list(1)
        return r[0]["s"] if r else 0

    sales = await total("deliveries", date_q(ms, me_), "total")
    other = await total("cash", {**date_q(ms, me_), "type": "debit", "category": "Pendapatan Lain-lain"}, "amount")
    expense = await total("expenses", date_q(ms, me_), "amount")
    d, k = await cash_sum({})
    rec = await db.invoices.aggregate([{"$group": {"_id": None, "b": {"$sum": "$total"}, "p": {"$sum": "$paid"}}}]).to_list(1)
    receivable = (rec[0]["b"] - rec[0]["p"]) if rec else 0
    sm = (today.replace(day=1) - timedelta(days=150)).replace(day=1).isoformat()
    s_m = {r["_id"]: r["s"] for r in await db.deliveries.aggregate([{"$match": {"date": {"$gte": sm}}},
           {"$group": {"_id": {"$substr": ["$date", 0, 7]}, "s": {"$sum": "$total"}}}]).to_list(None)}
    e_m = {r["_id"]: r["s"] for r in await db.expenses.aggregate([{"$match": {"date": {"$gte": sm}}},
           {"$group": {"_id": {"$substr": ["$date", 0, 7]}, "s": {"$sum": "$amount"}}}]).to_list(None)}
    trend = []
    for key in sorted(set(s_m) | set(e_m)):
        y, m = key.split("-")
        trend.append({"month": f"{MONTHS_ID[int(m) - 1]} {y[2:]}", "pendapatan": s_m.get(key, 0), "pengeluaran": e_m.get(key, 0)})
    dist = await _group_sum("expenses", date_q(ms, me_), "sub_category", "amount")
    main = await _group_sum("expenses", date_q(ms, me_), "main_category", "amount")
    unpaid = await db.invoices.find({"status": {"$ne": "Lunas"}}, {"_id": 0, "delivery_ids": 0}).sort("due_date", 1).to_list(6)
    return {"month_start": ms, "today": me_, "sales_month": sales + other, "expense_month": expense,
            "profit_month": sales + other - expense, "cash_balance": d - k, "receivable": receivable,
            "trend": trend, "expense_dist": dist, "expense_main": main, "unpaid_invoices": unpaid}


# ---------------- Logistics ----------------
class StockMoveIn(BaseModel):
    date: date
    item_id: str
    type: Literal["masuk", "keluar"]
    qty: float = Field(gt=0)
    note: str = ""


@api.get("/stock-moves")
async def list_moves(start: Optional[str] = None, end: Optional[str] = None, type: Optional[str] = None,
                     item_id: Optional[str] = None, _: dict = Depends(require_perm("stock_read"))):
    q = date_q(start, end)
    if type:
        q["type"] = type
    if item_id:
        q["item_id"] = item_id
    rows = await find("stock_moves", q, sort=[("date", -1), ("created_at", -1)], limit=3000)
    items = {i["id"]: i for i in await find("items")}
    for r in rows:
        it = items.get(r["item_id"], {})
        r.update(code=it.get("code", "-"), name=it.get("name", "-"), unit=it.get("unit", ""))
    return rows


@api.post("/stock-moves")
async def add_move(body: StockMoveIn, member: dict = Depends(require_perm("logistics"))):
    if not await db.items.find_one({"id": body.item_id}):
        raise HTTPException(404, "Barang tidak ditemukan")
    doc = {"id": nid(), "date": body.date.isoformat(), "item_id": body.item_id, "type": body.type, "qty": body.qty,
           "delta": body.qty if body.type == "masuk" else -body.qty, "note": body.note, "ref_type": "manual", "ref_id": None,
           "created_by": member.get("email", ""), "created_at": now()}
    await db.stock_moves.insert_one(dict(doc))
    return doc


@api.delete("/stock-moves/{mid}")
async def delete_move(mid: str, _: dict = Depends(require_perm("logistics"))):
    r = await db.stock_moves.delete_one({"id": mid, "ref_type": "manual"})
    if not r.deleted_count:
        raise HTTPException(400, "Mutasi dari belanja/opname dihapus melalui modul asalnya")
    return {"ok": True}


@api.get("/logistics/recap")
async def logistics_recap(start: str, end: str, _: dict = Depends(require_perm("stock_read"))):
    items = await find("items", sort=[("code", 1)])
    opening = await stock_map(before=start)
    rows = await db.stock_moves.aggregate([{"$match": date_q(start, end)},
                                           {"$group": {"_id": {"i": "$item_id", "t": "$type"}, "s": {"$sum": "$delta"}}}]).to_list(None)
    agg = {}
    for r in rows:
        agg.setdefault(r["_id"]["i"], {})[r["_id"]["t"]] = r["s"]
    out = []
    for it in items:
        a = agg.get(it["id"], {})
        o, i_, k, p = opening.get(it["id"], 0), a.get("masuk", 0), -a.get("keluar", 0), a.get("penyesuaian", 0)
        out.append({**it, "opening": round(o, 2), "in": round(i_, 2), "out": round(k, 2), "adjust": round(p, 2),
                    "closing": round(o + i_ - k + p, 2)})
    return out


class OpnameLine(BaseModel):
    item_id: str
    physical: float = Field(ge=0)
    reason: str = ""


class OpnameIn(BaseModel):
    date: date
    lines: List[OpnameLine]
    adjust: bool = True
    note: str = ""


@api.get("/opname")
async def list_opname(_: dict = Depends(require_perm("stock_read"))):
    return await find("opnames", sort=[("date", -1)])


@api.get("/opname/variance")
async def opname_variance(start: Optional[str] = None, end: Optional[str] = None,
                          _: dict = Depends(require_perm("stock_read", "reports"))):
    return await _opname_variance_report(start, end)


@api.get("/opname/prepare")
async def prepare_opname(on: str, _: dict = Depends(require_perm("logistics"))):
    items = await find("items", sort=[("code", 1)])
    stock = await stock_map(until=on)
    return [{"item_id": i["id"], "code": i["code"], "name": i["name"], "unit": i["unit"], "system": stock.get(i["id"], 0)} for i in items]


@api.post("/opname")
async def save_opname(body: OpnameIn, member: dict = Depends(require_perm("logistics"))):
    d = body.date.isoformat()
    items = {i["id"]: i for i in await find("items")}
    stock = await stock_map(until=d)
    oid = nid()
    lines = []
    for ln in body.lines:
        it = items.get(ln.item_id)
        if not it:
            continue
        sysq = stock.get(ln.item_id, 0)
        diff = round(ln.physical - sysq, 2)
        lines.append({"item_id": it["id"], "code": it["code"], "name": it["name"], "unit": it["unit"], "system": sysq,
                      "physical": ln.physical, "diff": diff, "reason": ln.reason})
        if body.adjust and diff:
            await db.stock_moves.insert_one({"id": nid(), "date": d, "item_id": it["id"], "type": "penyesuaian", "qty": abs(diff),
                                             "delta": diff, "note": f"Penyesuaian stock opname ({ln.reason or 'selisih'})",
                                             "ref_type": "opname", "ref_id": oid, "created_at": now()})
    doc = {"id": oid, "date": d, "period": d[:7], "lines": lines, "adjusted": body.adjust, "note": body.note,
           "created_by": member.get("email", ""), "created_at": now()}
    await db.opnames.insert_one(dict(doc))
    return doc


@api.delete("/opname/{oid}")
async def delete_opname(oid: str, _: dict = Depends(require_perm("logistics"))):
    await db.stock_moves.delete_many({"ref_type": "opname", "ref_id": oid})
    await db.opnames.delete_one({"id": oid})
    return {"ok": True}


@api.get("/")
async def root():
    return {"message": "NCD Catering API"}


app.include_router(api)
attach_auth_routes(app, db)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=[o.strip() for o in os.environ.get('CORS_ORIGINS', '*').split(',') if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')


@app.on_event("startup")
async def startup():
    await seed_if_empty(db)
    await seed_default_admin(db)
    app.state.index_task = asyncio.create_task(ensure_indexes())


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
