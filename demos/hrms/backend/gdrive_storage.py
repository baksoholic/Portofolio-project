"""Google Drive OAuth2 storage helper for HRMS file uploads and downloads.

Uses Google OAuth2 Client ID, Client Secret, and Refresh Token stored in
MongoDB (`db.settings`, `_id="app"`) with optional `.env` fallback.
Stores `path -> file_id` mappings in `db.gdrive_files` and caches folder IDs
in `db.gdrive_folders` for fast, multi-worker-safe uploads and downloads.
"""

from __future__ import annotations

import io
import logging
import os
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, Optional, Tuple

from google.auth.transport.requests import Request as GoogleAuthRequest
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload, MediaIoBaseUpload
from pymongo import MongoClient

logger = logging.getLogger(__name__)

DRIVE_SCOPES = ["https://www.googleapis.com/auth/drive.file", "https://www.googleapis.com/auth/drive"]
TOKEN_URI = "https://oauth2.googleapis.com/token"
FOLDER_MIME = "application/vnd.google-apps.folder"

_lock = threading.Lock()
_sync_client: Optional[MongoClient] = None
_sync_db = None
_cfg_cache: Optional[Dict[str, Any]] = None
_cfg_cache_ts: float = 0.0
_CFG_TTL_SECONDS = 10.0


def init_gdrive_sync_db(mongo_url: str, db_name: str):
    """Initialize the lazy synchronous PyMongo database handle."""
    global _sync_client, _sync_db
    with _lock:
        if _sync_client is None:
            _sync_client = MongoClient(mongo_url)
            _sync_db = _sync_client[db_name]
    return _sync_db


def _get_sync_db():
    global _sync_client, _sync_db
    if _sync_db is not None:
        return _sync_db
    mongo_url = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
    db_name = os.environ.get("DB_NAME", "hrms_db")
    return init_gdrive_sync_db(mongo_url, db_name)


def invalidate_gdrive_cfg_cache():
    """Clear the cached Google Drive configuration after settings updates."""
    global _cfg_cache, _cfg_cache_ts
    with _lock:
        _cfg_cache = None
        _cfg_cache_ts = 0.0


def get_gdrive_cfg(force_refresh: bool = False) -> Dict[str, Any]:
    """Return effective Google Drive configuration from DB settings + env fallback."""
    global _cfg_cache, _cfg_cache_ts
    now = time.monotonic()
    with _lock:
        if not force_refresh and _cfg_cache is not None and (now - _cfg_cache_ts) < _CFG_TTL_SECONDS:
            return dict(_cfg_cache)

    s = _get_sync_db().settings.find_one({"_id": "app"}) or {}
    cfg = {
        "gdrive_enabled": bool(s.get("gdrive_enabled", False)),
        "gdrive_client_id": str(s.get("gdrive_client_id") or os.environ.get("GOOGLE_DRIVE_CLIENT_ID") or "").strip(),
        "gdrive_client_secret": str(s.get("gdrive_client_secret") or os.environ.get("GOOGLE_DRIVE_CLIENT_SECRET") or "").strip(),
        "gdrive_refresh_token": str(s.get("gdrive_refresh_token") or os.environ.get("GOOGLE_DRIVE_REFRESH_TOKEN") or "").strip(),
        "gdrive_folder_id": str(s.get("gdrive_folder_id") or os.environ.get("GOOGLE_DRIVE_FOLDER_ID") or "").strip(),
    }
    with _lock:
        _cfg_cache = dict(cfg)
        _cfg_cache_ts = now
    return cfg


def is_gdrive_configured(cfg: Optional[Dict[str, Any]] = None) -> bool:
    c = cfg if cfg is not None else get_gdrive_cfg()
    return bool(c.get("gdrive_client_id") and c.get("gdrive_client_secret") and c.get("gdrive_refresh_token"))


def is_gdrive_active(cfg: Optional[Dict[str, Any]] = None) -> bool:
    c = cfg if cfg is not None else get_gdrive_cfg()
    return bool(c.get("gdrive_enabled")) and is_gdrive_configured(c)


def _build_drive_service(cfg: Dict[str, Any]):
    creds = Credentials(
        token=None,
        refresh_token=cfg["gdrive_refresh_token"],
        token_uri=TOKEN_URI,
        client_id=cfg["gdrive_client_id"],
        client_secret=cfg["gdrive_client_secret"],
        scopes=DRIVE_SCOPES,
    )
    creds.refresh(GoogleAuthRequest())
    return build("drive", "v3", credentials=creds, cache_discovery=False)


def _escape_query_val(val: str) -> str:
    return val.replace("\\", "\\\\").replace("'", "\\'")


def _get_or_create_folder(service, folder_name: str, parent_id: Optional[str]) -> str:
    """Find or create a folder under parent_id, caching the mapping in MongoDB."""
    db = _get_sync_db()
    cache_key = f"{parent_id or 'root'}/{folder_name}"
    cached = db.gdrive_folders.find_one({"key": cache_key}, {"_id": 0, "folder_id": 1})
    if cached and cached.get("folder_id"):
        return cached["folder_id"]

    q_parts = [
        f"name = '{_escape_query_val(folder_name)}'",
        f"mimeType = '{FOLDER_MIME}'",
        "trashed = false",
    ]
    if parent_id:
        q_parts.append(f"'{_escape_query_val(parent_id)}' in parents")
    else:
        q_parts.append("'root' in parents")

    res = service.files().list(
        q=" and ".join(q_parts),
        spaces="drive",
        fields="files(id, name)",
        pageSize=1,
        supportsAllDrives=True,
        includeItemsFromAllDrives=True,
    ).execute()
    files = res.get("files") or []
    if files:
        fid = files[0]["id"]
    else:
        meta: Dict[str, Any] = {"name": folder_name, "mimeType": FOLDER_MIME}
        if parent_id:
            meta["parents"] = [parent_id]
        created = service.files().create(
            body=meta,
            fields="id",
            supportsAllDrives=True,
        ).execute()
        fid = created["id"]

    db.gdrive_folders.update_one(
        {"key": cache_key},
        {"$set": {"key": cache_key, "folder_id": fid, "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True,
    )
    return fid


def _resolve_target_folder(service, folder_segments: list[str], root_folder_id: str) -> Optional[str]:
    parent_id: Optional[str] = root_folder_id or None
    for seg in folder_segments:
        if not seg:
            continue
        parent_id = _get_or_create_folder(service, seg, parent_id)
    return parent_id


def upload_to_gdrive(path: str, data: bytes, content_type: str, cfg: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Upload bytes to Google Drive and record the path -> file_id mapping in MongoDB."""
    c = cfg if cfg is not None else get_gdrive_cfg()
    if not is_gdrive_configured(c):
        raise RuntimeError("Konfigurasi Google Drive (Client ID, Client Secret, Refresh Token) belum lengkap")

    service = _build_drive_service(c)
    clean_parts = [p for p in path.replace("\\", "/").strip("/").split("/") if p]
    if not clean_parts:
        raise ValueError("Path upload tidak valid")

    filename = clean_parts[-1]
    folder_segments = clean_parts[:-1]
    parent_id = _resolve_target_folder(service, folder_segments, c.get("gdrive_folder_id") or "")

    file_metadata: Dict[str, Any] = {"name": filename}
    if parent_id:
        file_metadata["parents"] = [parent_id]

    media = MediaIoBaseUpload(io.BytesIO(data), mimetype=content_type or "application/octet-stream", resumable=False)
    created = service.files().create(
        body=file_metadata,
        media_body=media,
        fields="id, name, size, mimeType, webViewLink",
        supportsAllDrives=True,
    ).execute()

    file_id = created["id"]
    now = datetime.now(timezone.utc).isoformat()
    _get_sync_db().gdrive_files.update_one(
        {"path": path},
        {
            "$set": {
                "path": path,
                "file_id": file_id,
                "name": filename,
                "content_type": content_type or "application/octet-stream",
                "size": len(data),
                "web_view_link": created.get("webViewLink") or "",
                "updated_at": now,
            }
        },
        upsert=True,
    )
    return {
        "path": path,
        "size": len(data),
        "content_type": content_type or "application/octet-stream",
        "storage": "gdrive",
        "gdrive_file_id": file_id,
    }


def download_from_gdrive(path: str, cfg: Optional[Dict[str, Any]] = None) -> Optional[Tuple[bytes, str]]:
    """Download file bytes from Google Drive if path is mapped in MongoDB. Returns None if not mapped."""
    doc = _get_sync_db().gdrive_files.find_one({"path": path}, {"_id": 0, "file_id": 1, "content_type": 1})
    if not doc or not doc.get("file_id"):
        return None

    c = cfg if cfg is not None else get_gdrive_cfg()
    if not is_gdrive_configured(c):
        raise FileNotFoundError(f"File {path} tersimpan di Google Drive, tetapi kredensial Google Drive belum dikonfigurasi")

    service = _build_drive_service(c)
    request = service.files().get_media(fileId=doc["file_id"], supportsAllDrives=True)
    buf = io.BytesIO()
    downloader = MediaIoBaseDownload(buf, request)
    done = False
    while not done:
        _, done = downloader.next_chunk()
    return buf.getvalue(), (doc.get("content_type") or "application/octet-stream")


def test_gdrive_connection(cfg: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Verify Google Drive OAuth2 credentials and optional target folder access."""
    c = cfg if cfg is not None else get_gdrive_cfg(force_refresh=True)
    if not c.get("gdrive_client_id"):
        return {"ok": False, "detail": "Google Client ID belum diisi"}
    if not c.get("gdrive_client_secret"):
        return {"ok": False, "detail": "Google Client Secret belum diisi"}
    if not c.get("gdrive_refresh_token"):
        return {"ok": False, "detail": "Google Refresh Token belum diisi"}

    try:
        service = _build_drive_service(c)
        about = service.about().get(fields="user(emailAddress,displayName)").execute()
        u = about.get("user") or {}
        folder_name = ""
        folder_id = (c.get("gdrive_folder_id") or "").strip()
        if folder_id:
            fmeta = service.files().get(
                fileId=folder_id,
                fields="id,name,mimeType,trashed",
                supportsAllDrives=True,
            ).execute()
            if fmeta.get("trashed"):
                return {"ok": False, "detail": f"Folder Google Drive '{fmeta.get('name')}' berada di Trash"}
            if fmeta.get("mimeType") != FOLDER_MIME:
                return {"ok": False, "detail": f"ID '{folder_id}' bukan merupakan folder Google Drive"}
            folder_name = fmeta.get("name") or folder_id
        return {
            "ok": True,
            "email": u.get("emailAddress") or "",
            "display_name": u.get("displayName") or "",
            "folder_name": folder_name,
        }
    except Exception as ex:
        logger.error("Google Drive test connection failed: %s", ex)
        return {"ok": False, "detail": f"Koneksi Google Drive gagal: {ex}"}
