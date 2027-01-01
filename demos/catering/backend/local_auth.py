"""Local email/password + JWT authentication stored in MongoDB."""

import os
import secrets
import uuid
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

local_auth_router = APIRouter(prefix="/api/auth")

JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = 24 * 7  # 7 days
_EPHEMERAL_SECRET = secrets.token_urlsafe(32)


def _jwt_secret() -> str:
    return os.environ.get("JWT_SECRET") or _EPHEMERAL_SECRET


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRE_HOURS),
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, _jwt_secret(), algorithm=JWT_ALGORITHM)


def verify_token(token: str) -> dict:
    try:
        return jwt.decode(token, _jwt_secret(), algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Sesi tidak valid atau sudah berakhir. Silakan masuk kembali.")


def require_user(request: Request) -> dict:
    auth = request.headers.get("authorization", "")
    token = auth[7:].strip() if auth.lower().startswith("bearer ") else ""
    if not token:
        raise HTTPException(status_code=401, detail="Belum login")
    claims = verify_token(token)
    return {"user_id": claims["sub"], "email": claims.get("email", ""), "claims": claims}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def seed_default_admin(db) -> None:
    """Create a default admin user if no admin exists yet."""
    existing_admin = await db.users.find_one({"role": "admin"})
    if existing_admin:
        return
    email = os.environ.get("ADMIN_EMAIL", "admin.catering@educatech.my.id").split(",")[0].strip().lower() or "admin.catering@educatech.my.id"
    password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": email})
    if existing:
        await db.users.update_one(
            {"email": email},
            {"$set": {"role": "admin", "password_hash": hash_password(password)}},
        )
        return
    await db.users.insert_one({
        "user_id": str(uuid.uuid4()),
        "email": email,
        "name": "Admin NCD",
        "role": "admin",
        "password_hash": hash_password(password),
        "created_at": _now(),
    })


class LoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=150)
    password: str = Field(min_length=1, max_length=200)


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=3, max_length=150)
    password: str = Field(min_length=6, max_length=200)


def _public_user(u: dict) -> dict:
    return {
        "user_id": u["user_id"],
        "email": u.get("email", ""),
        "name": u.get("name", ""),
        "role": u.get("role", "menunggu"),
    }


def attach_auth_routes(app, db):
    @local_auth_router.post("/login")
    async def login(body: LoginIn):
        email = body.email.strip().lower()
        user = await db.users.find_one({"email": email}, {"_id": 0})
        if not user or not user.get("password_hash") or not verify_password(body.password, user["password_hash"]):
            raise HTTPException(status_code=401, detail="Email atau password salah")
        token = create_token(user["user_id"], email)
        return {"token": token, "user": _public_user(user)}

    @local_auth_router.post("/register")
    async def register(body: RegisterIn):
        email = body.email.strip().lower()
        if await db.users.find_one({"email": email}):
            raise HTTPException(status_code=400, detail="Email sudah terdaftar")
        admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
        has_admin = await db.users.find_one({"role": "admin"})
        role = "admin" if (email in admins or not has_admin) else "menunggu"
        doc = {
            "user_id": str(uuid.uuid4()),
            "email": email,
            "name": body.name.strip(),
            "role": role,
            "password_hash": hash_password(body.password),
            "created_at": _now(),
        }
        await db.users.insert_one(dict(doc))
        token = create_token(doc["user_id"], email)
        return {"token": token, "user": _public_user(doc)}

    app.include_router(local_auth_router)
