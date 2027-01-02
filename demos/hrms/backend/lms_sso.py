import html
import logging
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import parse_qsl, quote, urlencode, urlparse, urlunparse

import jwt
from fastapi import APIRouter, Depends, Form, Header, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse

logger = logging.getLogger("lms_sso")

DEFAULT_ALLOWED_REDIRECT_URIS = [
    "https://lms.educatech.my.id/api/auth/hrms/callback",
    "http://localhost:3000/api/auth/hrms/callback",
]
VALID_LMS_UNITS = ("TKIT", "SDIT", "SMPIT", "SMAIT")
OAUTH_ISSUER = "hrms.educatech.my.id"
AUTH_CODE_TTL_SECONDS = 120
ID_TOKEN_TTL_SECONDS = 300


def _parse_redirect_uris(raw: Any) -> List[str]:
    if isinstance(raw, list):
        items = [str(u or "").strip() for u in raw]
    elif isinstance(raw, str):
        items = [u.strip() for u in raw.split(",")]
    else:
        items = []
    cleaned = [u for u in items if u]
    return cleaned or list(DEFAULT_ALLOWED_REDIRECT_URIS)


def _map_lms_unit(raw_unit: Optional[str]) -> str:
    txt = str(raw_unit or "").strip().upper()
    for code in VALID_LMS_UNITS:
        if code in txt:
            return code
    return "SDIT"


def _map_lms_role(raw_role: Optional[str]) -> str:
    return "superadmin" if str(raw_role or "").strip().lower() in ("admin", "kabid_sdm") else "guru"


def _oauth_error_html(title: str, detail: str, status_code: int = 400) -> HTMLResponse:
    safe_title = html.escape(title)
    safe_detail = html.escape(detail)
    body = f"""<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{safe_title} — HRMS EDU SSO</title>
  <style>
    body {{ font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }}
    .card {{ max-width: 460px; width: 100%; background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 28px; box-shadow: 0 4px 18px rgba(15,23,42,.06); }}
    .tag {{ font-family: monospace; font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: #dc2626; margin-bottom: 8px; }}
    h1 {{ font-size: 20px; margin: 0 0 10px; }}
    p {{ font-size: 14px; line-height: 1.55; color: #475569; margin: 0 0 18px; }}
    a {{ display: inline-block; padding: 8px 14px; background: #047857; color: #fff; text-decoration: none; border-radius: 4px; font-size: 13px; font-weight: 600; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="tag">OAuth 2.0 SSO Error</div>
    <h1>{safe_title}</h1>
    <p>{safe_detail}</p>
    <a href="/login">Kembali ke HRMS EDU</a>
  </div>
</body>
</html>"""
    return HTMLResponse(content=body, status_code=status_code)


def _append_query_params(base_url: str, extra: Dict[str, str]) -> str:
    parsed = urlparse(base_url)
    existing = parse_qsl(parsed.query, keep_blank_values=True)
    merged = existing + [(k, v) for k, v in extra.items() if v is not None]
    return urlunparse(parsed._replace(query=urlencode(merged)))


async def get_effective_lms_config(db) -> Dict[str, Any]:
    """Resolve OAuth client & sync secret from env vars first, then DB settings (auto-seeding if missing)."""
    st: Dict[str, Any] = {}
    if db is not None:
        try:
            doc = await db.settings.find_one({"_id": "app"}, {"_id": 0, "lms_sso": 1}) or {}
            if isinstance(doc.get("lms_sso"), dict):
                st = doc["lms_sso"]
        except Exception as exc:
            logger.warning("Failed to read lms_sso config from DB: %s", exc)

    env_client_id = (os.environ.get("LMS_OAUTH_CLIENT_ID") or "").strip()
    env_client_secret = (os.environ.get("LMS_OAUTH_CLIENT_SECRET") or "").strip()
    env_jwt_secret = (os.environ.get("LMS_OAUTH_JWT_SECRET") or "").strip()
    env_sync_secret = (os.environ.get("LMS_SYNC_SECRET") or os.environ.get("HRMS_SYNC_SECRET") or "").strip()
    env_redirects = (os.environ.get("LMS_OAUTH_ALLOWED_REDIRECT_URIS") or "").strip()

    client_id = env_client_id or str(st.get("client_id") or "").strip() or "educatech-lms-demo"
    client_secret = env_client_secret or str(st.get("client_secret") or "").strip()
    jwt_secret = env_jwt_secret or str(st.get("jwt_secret") or "").strip()
    sync_secret = env_sync_secret or str(st.get("sync_secret") or "").strip()
    allowed_redirect_uris = _parse_redirect_uris(env_redirects or st.get("allowed_redirect_uris"))

    needs_persist = False
    if not client_secret:
        client_secret = secrets.token_hex(32)
        needs_persist = True
    if not jwt_secret:
        jwt_secret = secrets.token_hex(32)
        needs_persist = True
    if not sync_secret:
        sync_secret = secrets.token_hex(32)
        needs_persist = True

    if needs_persist and db is not None:
        try:
            await db.settings.update_one(
                {"_id": "app"},
                {
                    "$set": {
                        "lms_sso": {
                            "client_id": client_id,
                            "client_secret": client_secret,
                            "jwt_secret": jwt_secret,
                            "sync_secret": sync_secret,
                            "allowed_redirect_uris": allowed_redirect_uris,
                        }
                    }
                },
                upsert=True,
            )
        except Exception as exc:
            logger.warning("Failed to persist generated lms_sso config: %s", exc)

    return {
        "client_id": client_id,
        "client_secret": client_secret,
        "jwt_secret": jwt_secret,
        "sync_secret": sync_secret,
        "allowed_redirect_uris": allowed_redirect_uris,
    }


def create_lms_routers(db, *, require_superadmin):
    """Create (root_oauth_router, api_lms_router) for OAuth 2.0 SSO and LMS training sync."""
    oauth_router = APIRouter(tags=["OAuth SSO"])
    api_lms_router = APIRouter(prefix="/api", tags=["LMS Integration"])

    async def _resolve_logged_in_user(request: Request) -> Optional[dict]:
        token = request.cookies.get("session_token")
        if not token:
            return None
        session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
        if not session:
            return None
        expires_at = session.get("expires_at")
        if isinstance(expires_at, str):
            try:
                expires_at = datetime.fromisoformat(expires_at)
            except Exception:
                return None
        if not isinstance(expires_at, datetime):
            return None
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            return None
        return await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})

    async def _authorize_handler(
        request: Request,
        response_type: str = "",
        client_id: str = "",
        redirect_uri: str = "",
        scope: str = "openid profile employee",
        state: Optional[str] = None,
    ):
        cfg = await get_effective_lms_config(db)

        if response_type != "code":
            return _oauth_error_html(
                "Permintaan OAuth Tidak Valid",
                "Parameter response_type wajib bernilai 'code'.",
                status_code=400,
            )

        if not client_id or not secrets.compare_digest(client_id, cfg["client_id"]):
            return _oauth_error_html(
                "Client Tidak Dikenal",
                "client_id tidak terdaftar pada HRMS EDU SSO.",
                status_code=400,
            )

        # Exact match against allowed_redirect_uris (prevents open redirect)
        if not redirect_uri or redirect_uri not in cfg["allowed_redirect_uris"]:
            return _oauth_error_html(
                "Redirect URI Tidak Diizinkan",
                "redirect_uri tidak cocok dengan daftar callback yang terdaftar.",
                status_code=400,
            )

        user_doc = await _resolve_logged_in_user(request)
        if not user_doc:
            # Always redirect to internal /oauth/authorize path after login
            auth_qs = urlencode(
                [
                    ("response_type", response_type),
                    ("client_id", client_id),
                    ("redirect_uri", redirect_uri),
                    ("scope", scope or "openid profile employee"),
                    *( [("state", state)] if state is not None else [] ),
                ]
            )
            next_path = f"/oauth/authorize?{auth_qs}"
            return RedirectResponse(url=f"/login?next={quote(next_path, safe='')}", status_code=302)

        now = datetime.now(timezone.utc)
        auth_code = secrets.token_urlsafe(32)
        await db.oauth_codes.insert_one(
            {
                "code": auth_code,
                "user_id": user_doc["user_id"],
                "client_id": client_id,
                "redirect_uri": redirect_uri,
                "scope": scope or "openid profile employee",
                "used": False,
                "expires_at": (now + timedelta(seconds=AUTH_CODE_TTL_SECONDS)).isoformat(),
                "created_at": now.isoformat(),
            }
        )

        extra_params = {"code": auth_code}
        if state is not None:
            extra_params["state"] = state
        target_url = _append_query_params(redirect_uri, extra_params)
        return RedirectResponse(url=target_url, status_code=302)

    async def _token_handler(
        grant_type: str = Form(""),
        code: str = Form(""),
        redirect_uri: str = Form(""),
        client_id: str = Form(""),
        client_secret: str = Form(""),
    ):
        cfg = await get_effective_lms_config(db)

        if (
            not client_id
            or not client_secret
            or not secrets.compare_digest(client_id, cfg["client_id"])
            or not secrets.compare_digest(client_secret, cfg["client_secret"])
        ):
            return JSONResponse({"error": "invalid_client"}, status_code=401)

        if grant_type != "authorization_code" or not code:
            return JSONResponse({"error": "invalid_grant"}, status_code=400)

        now = datetime.now(timezone.utc)
        # Atomic one-time code consumption
        code_doc = await db.oauth_codes.find_one_and_update(
            {"code": code, "client_id": client_id, "used": False},
            {"$set": {"used": True, "used_at": now.isoformat()}},
        )
        if not code_doc:
            return JSONResponse({"error": "invalid_grant"}, status_code=400)

        if code_doc.get("redirect_uri") != redirect_uri:
            return JSONResponse({"error": "invalid_grant"}, status_code=400)

        expires_at = code_doc.get("expires_at")
        if isinstance(expires_at, str):
            try:
                expires_at = datetime.fromisoformat(expires_at)
            except Exception:
                return JSONResponse({"error": "invalid_grant"}, status_code=400)
        if not isinstance(expires_at, datetime):
            return JSONResponse({"error": "invalid_grant"}, status_code=400)
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < now:
            return JSONResponse({"error": "invalid_grant"}, status_code=400)

        user_doc = await db.users.find_one({"user_id": code_doc["user_id"]}, {"_id": 0})
        if not user_doc:
            return JSONResponse({"error": "invalid_grant"}, status_code=400)

        emp_doc = None
        if user_doc.get("employee_id"):
            emp_doc = await db.employees.find_one({"id": user_doc["employee_id"]}, {"_id": 0})
        if not emp_doc and user_doc.get("email"):
            emp_doc = await db.employees.find_one(
                {"email": {"$regex": f"^{re.escape(user_doc['email'].strip())}$", "$options": "i"}},
                {"_id": 0},
            )

        emp_identifier = str(
            (emp_doc or {}).get("nip")
            or (emp_doc or {}).get("id")
            or user_doc.get("employee_id")
            or user_doc["user_id"]
        ).strip()
        full_name = str((emp_doc or {}).get("nama") or user_doc.get("name") or "").strip()
        email = str((emp_doc or {}).get("email") or user_doc.get("email") or "").strip().lower()
        unit = _map_lms_unit((emp_doc or {}).get("unit") or user_doc.get("unit"))
        position = str((emp_doc or {}).get("jabatan") or user_doc.get("jabatan") or "").strip()
        role = _map_lms_role(user_doc.get("role"))

        user_active = user_doc.get("is_active", True) is not False
        emp_status = str((emp_doc or {}).get("status_aktif") or "aktif").strip().lower()
        emp_active = True if not emp_doc else (emp_status == "aktif")
        is_active = bool(user_active and emp_active)

        iat = int(now.timestamp())
        claims = {
            "iss": OAUTH_ISSUER,
            "aud": cfg["client_id"],
            "sub": emp_identifier,
            "iat": iat,
            "exp": iat + ID_TOKEN_TTL_SECONDS,
            "employee_id": emp_identifier,
            "full_name": full_name,
            "email": email,
            "unit": unit,
            "position": position,
            "role": role,
            "is_active": is_active,
        }
        id_token = jwt.encode(claims, cfg["jwt_secret"], algorithm="HS256")
        if isinstance(id_token, bytes):
            id_token = id_token.decode("utf-8")

        return JSONResponse(
            {
                "id_token": id_token,
                "token_type": "Bearer",
                "expires_in": ID_TOKEN_TTL_SECONDS,
            },
            status_code=200,
        )

    @oauth_router.get("/oauth/authorize")
    async def oauth_authorize(
        request: Request,
        response_type: str = "",
        client_id: str = "",
        redirect_uri: str = "",
        scope: str = "openid profile employee",
        state: Optional[str] = None,
    ):
        return await _authorize_handler(request, response_type, client_id, redirect_uri, scope, state)

    @oauth_router.post("/oauth/token")
    async def oauth_token(
        grant_type: str = Form(""),
        code: str = Form(""),
        redirect_uri: str = Form(""),
        client_id: str = Form(""),
        client_secret: str = Form(""),
    ):
        return await _token_handler(grant_type, code, redirect_uri, client_id, client_secret)

    # Alias under /api/oauth/* for reverse-proxies that only forward /api/*
    @api_lms_router.get("/oauth/authorize")
    async def api_oauth_authorize(
        request: Request,
        response_type: str = "",
        client_id: str = "",
        redirect_uri: str = "",
        scope: str = "openid profile employee",
        state: Optional[str] = None,
    ):
        return await _authorize_handler(request, response_type, client_id, redirect_uri, scope, state)

    @api_lms_router.post("/oauth/token")
    async def api_oauth_token(
        grant_type: str = Form(""),
        code: str = Form(""),
        redirect_uri: str = Form(""),
        client_id: str = Form(""),
        client_secret: str = Form(""),
    ):
        return await _token_handler(grant_type, code, redirect_uri, client_id, client_secret)

    async def _verify_sync_secret(
        authorization: Optional[str],
        x_lms_secret: Optional[str],
    ) -> None:
        cfg = await get_effective_lms_config(db)
        expected_secret = cfg["sync_secret"]

        provided_secret = ""
        if authorization and authorization.lower().startswith("bearer "):
            provided_secret = authorization.split(" ", 1)[1].strip()
        elif x_lms_secret:
            provided_secret = x_lms_secret.strip()

        if not provided_secret or not expected_secret or not secrets.compare_digest(provided_secret, expected_secret):
            raise HTTPException(status_code=401, detail="Unauthorized")

    @api_lms_router.get("/integrations/lms/employees")
    async def list_lms_employees(
        authorization: Optional[str] = Header(None),
        x_lms_secret: Optional[str] = Header(None),
    ):
        await _verify_sync_secret(authorization, x_lms_secret)

        active_query = {
            "$or": [
                {"status_aktif": "aktif"},
                {"status_aktif": {"$exists": False}},
                {"status_aktif": ""},
            ]
        }
        emps = await db.employees.find(
            active_query,
            {"_id": 0, "id": 1, "nip": 1, "nama": 1, "email": 1, "unit": 1, "jabatan": 1, "status_aktif": 1},
        ).sort("nama", 1).to_list(5000)

        users = await db.users.find(
            {},
            {"_id": 0, "employee_id": 1, "email": 1, "role": 1, "is_active": 1},
        ).to_list(5000)
        user_by_emp_id = {u["employee_id"]: u for u in users if u.get("employee_id")}
        user_by_email = {
            str(u["email"]).strip().lower(): u
            for u in users
            if str(u.get("email") or "").strip()
        }

        result = []
        for emp in emps:
            emp_id = str(emp.get("nip") or emp.get("id") or "").strip()
            full_name = str(emp.get("nama") or "").strip()
            raw_email = str(emp.get("email") or "").strip().lower()

            user_doc = user_by_emp_id.get(emp.get("id")) or (user_by_email.get(raw_email) if raw_email else None)
            email = raw_email or str((user_doc or {}).get("email") or "").strip().lower()
            if not emp_id or not full_name or not email:
                continue

            # Pertahankan nama/kode unit persis (mis. "SD Nusantara 02" tetap "SD Nusantara 02", tidak digabung ke "SD")
            unit = str(emp.get("unit") or "").strip()
            position = str(emp.get("jabatan") or "").strip()

            raw_user_role = str((user_doc or {}).get("role") or "").strip().lower()
            if raw_user_role in ("admin", "kabid_sdm"):
                lms_role = "superadmin"
            elif raw_user_role == "viewer":
                lms_role = "viewer"
            else:
                lms_role = "guru"

            user_active = True if not user_doc else (user_doc.get("is_active", True) is not False)
            emp_active = str(emp.get("status_aktif") or "aktif").strip().lower() == "aktif"
            is_active = bool(emp_active and user_active)

            result.append({
                "employee_id": emp_id,
                "full_name": full_name,
                "email": email,
                "unit": unit,
                "position": position,
                "role": lms_role,
                "is_active": is_active,
            })

        return {"employees": result}

    @api_lms_router.post("/integrations/lms/trainings")
    async def receive_lms_training(
        body: dict,
        authorization: Optional[str] = Header(None),
        x_lms_secret: Optional[str] = Header(None),
    ):
        await _verify_sync_secret(authorization, x_lms_secret)

        serial = str(body.get("serial") or "").strip()
        title = str(body.get("title") or "").strip()
        if not serial or not title:
            raise HTTPException(status_code=400, detail="serial dan title wajib diisi")

        emp_key = str(body.get("employee_id") or "").strip()
        email_key = str(body.get("email") or "").strip().lower()

        emp = None
        if emp_key:
            emp = await db.employees.find_one({"nip": emp_key}, {"_id": 0})
            if not emp:
                emp = await db.employees.find_one({"id": emp_key}, {"_id": 0})
        if not emp and email_key:
            emp = await db.employees.find_one(
                {"email": {"$regex": f"^{re.escape(email_key)}$", "$options": "i"}},
                {"_id": 0},
            )
        if not emp:
            raise HTTPException(status_code=404, detail="Pegawai tidak ditemukan")

        source_raw = str(body.get("source") or "online").strip().lower()
        sumber_label = "Educatech LMS Online" if source_raw == "online" else "Pelatihan Offline Educatech LMS"
        score = body.get("score")
        duration_hours = body.get("duration_hours")
        instructor = str(body.get("instructor") or "").strip() or None
        training_date = str(body.get("training_date") or "").strip() or None
        issued_at = str(body.get("issued_at") or "").strip() or None
        verify_url = str(body.get("verify_url") or "").strip() or None

        date_for_year = training_date or issued_at or ""
        tahun_str = date_for_year[:4] if len(date_for_year) >= 4 and date_for_year[:4].isdigit() else str(datetime.now(timezone.utc).year)
        durasi_str = f"{duration_hours} jam" if duration_hours is not None else (f"Nilai: {score}" if score is not None else "")

        training_item = {
            "nama_pelatihan": title,
            "penyelenggara": instructor or sumber_label,
            "tahun": tahun_str,
            "durasi": durasi_str,
            "sertifikat": serial,
            "serial": serial,
            "source": source_raw,
            "sumber": sumber_label,
            "score": score,
            "duration_hours": duration_hours,
            "instructor": instructor,
            "training_date": training_date,
            "issued_at": issued_at,
            "verify_url": verify_url,
        }

        now_iso = datetime.now(timezone.utc).isoformat()
        await db.lms_trainings.update_one(
            {"serial": serial},
            {
                "$set": {
                    **training_item,
                    "pegawai_id": emp["id"],
                    "nip": emp.get("nip") or "",
                    "email": emp.get("email") or email_key,
                    "unit": body.get("unit") or emp.get("unit") or "",
                    "updated_at": now_iso,
                },
                "$setOnInsert": {"created_at": now_iso},
            },
            upsert=True,
        )

        existing_list = list(emp.get("pelatihan") or [])
        replaced = False
        updated_list = []
        for row in existing_list:
            if (row.get("serial") and row.get("serial") == serial) or (row.get("sertifikat") and row.get("sertifikat") == serial):
                updated_list.append(training_item)
                replaced = True
            else:
                updated_list.append(row)
        if not replaced:
            updated_list.append(training_item)

        await db.employees.update_one(
            {"id": emp["id"]},
            {"$set": {"pelatihan": updated_list, "updated_at": now_iso}},
        )
        return {"ok": True, "serial": serial}

    @api_lms_router.get("/integrations/lms/config")
    async def get_lms_config(user=Depends(require_superadmin)):
        cfg = await get_effective_lms_config(db)
        return {
            "sso_url": "https://hrms.educatech.my.id",
            "callback_url": "https://lms.educatech.my.id/api/auth/hrms/callback",
            "client_id": cfg["client_id"],
            "client_secret": cfg["client_secret"],
            "jwt_secret": cfg["jwt_secret"],
            "sync_secret": cfg["sync_secret"],
            "allowed_redirect_uris": cfg["allowed_redirect_uris"],
        }

    return oauth_router, api_lms_router
