"""Google Drive v3 upload helper using OAuth2 Client ID, Client Secret, and Refresh Token."""

import json
import os
import requests
from fastapi import HTTPException

TOKEN_URL = "https://oauth2.googleapis.com/token"
UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files"
PERMISSIONS_URL = "https://www.googleapis.com/drive/v3/files/{file_id}/permissions"


def is_configured() -> bool:
    return bool(
        os.environ.get("GDRIVE_CLIENT_ID")
        and os.environ.get("GDRIVE_CLIENT_SECRET")
        and os.environ.get("GDRIVE_REFRESH_TOKEN")
    )


def _get_access_token() -> str:
    client_id = os.environ.get("GDRIVE_CLIENT_ID", "").strip()
    client_secret = os.environ.get("GDRIVE_CLIENT_SECRET", "").strip()
    refresh_token = os.environ.get("GDRIVE_REFRESH_TOKEN", "").strip()
    if not (client_id and client_secret and refresh_token):
        raise HTTPException(
            status_code=503,
            detail="Google Drive belum dikonfigurasi. Isi GDRIVE_CLIENT_ID, GDRIVE_CLIENT_SECRET, dan GDRIVE_REFRESH_TOKEN di file .env server.",
        )
    resp = requests.post(
        TOKEN_URL,
        data={
            "client_id": client_id,
            "client_secret": client_secret,
            "refresh_token": refresh_token,
            "grant_type": "refresh_token",
        },
        timeout=15,
    )
    if resp.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail="Gagal autentikasi ke Google Drive. Periksa kembali Client ID, Secret, dan Refresh Token.",
        )
    token = resp.json().get("access_token")
    if not token:
        raise HTTPException(status_code=502, detail="Token akses Google Drive tidak diterima.")
    return token


def upload_proof_file(filename: str, content: bytes, content_type: str) -> dict:
    """Upload a receipt/proof file to Google Drive and return its shareable view URL."""
    access_token = _get_access_token()
    folder_id = os.environ.get("GDRIVE_FOLDER_ID", "").strip()

    metadata = {"name": filename}
    if folder_id:
        metadata["parents"] = [folder_id]

    headers = {"Authorization": f"Bearer {access_token}"}
    files = {
        "metadata": ("metadata", json.dumps(metadata), "application/json; charset=UTF-8"),
        "file": (filename, content, content_type or "application/octet-stream"),
    }
    resp = requests.post(
        UPLOAD_URL,
        params={"uploadType": "multipart", "fields": "id,name,webViewLink,webContentLink"},
        headers=headers,
        files=files,
        timeout=60,
    )
    if resp.status_code not in (200, 201):
        raise HTTPException(
            status_code=502,
            detail=f"Gagal mengunggah file ke Google Drive ({resp.status_code}).",
        )
    info = resp.json()
    file_id = info.get("id")

    # Make link readable so staff can open the receipt directly from the app
    if file_id:
        try:
            requests.post(
                PERMISSIONS_URL.format(file_id=file_id),
                headers={**headers, "Content-Type": "application/json"},
                json={"role": "reader", "type": "anyone"},
                timeout=15,
            )
        except requests.RequestException:
            pass

    url = info.get("webViewLink") or (f"https://drive.google.com/file/d/{file_id}/view" if file_id else "")
    return {
        "file_id": file_id,
        "name": info.get("name", filename),
        "url": url,
    }
