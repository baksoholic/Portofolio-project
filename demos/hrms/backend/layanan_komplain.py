import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile

LAYANAN_TYPES = {
    "mutasi_bpjs": {
        "label": "Permohonan Mutasi BPJS",
        "require_attachment": True,
        "attachment_hint": "Wajib unggah Kartu Keluarga (KK) atau bukti pendukung relevan (Akte/KTP).",
    },
    "update_keluarga": {
        "label": "Permohonan Update Data Keluarga",
        "require_attachment": True,
        "attachment_hint": "Wajib unggah Kartu Keluarga (KK) atau bukti pendukung relevan (Akte/KTP).",
    },
    "surat_keterangan_bekerja": {
        "label": "Permohonan Surat Keterangan Bekerja",
        "require_attachment": False,
        "attachment_hint": "Lampiran bersifat opsional.",
    },
    "pengesahan_slip_gaji": {
        "label": "Permohonan Pengesahan Slip Gaji",
        "require_attachment": False,
        "attachment_hint": "Lampiran bersifat opsional (mis. slip gaji / keperluan pengesahan).",
    },
}

ALLOWED_UPLOAD_EXTS = {"jpg", "jpeg", "png", "webp", "pdf"}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


def _compute_sla_deadline(start_utc: datetime, workdays: int = 2) -> str:
    """Add N working days (skipping Sundays) in WIB (UTC+7) and return ISO date YYYY-MM-DD."""
    wib = start_utc.astimezone(timezone(timedelta(hours=7))).date()
    added = 0
    cur = wib
    while added < workdays:
        cur += timedelta(days=1)
        if cur.weekday() != 6:  # 6 = Sunday
            added += 1
    return cur.isoformat()


def create_layanan_komplain_router(
    db,
    *,
    app_name: str,
    put_object,
    current_user,
    require_approver,
):
    router = APIRouter(prefix="/api", tags=["Layanan & Komplain Gaji"])

    # =========================================================
    # 1. KOMPLAIN GAJI (SLIP GAJI)
    # =========================================================
    @router.post("/gaji/{gid}/komplain")
    async def create_gaji_komplain(gid: str, body: dict, user=Depends(current_user)):
        g = await db.gaji.find_one({"id": gid}, {"_id": 0})
        if not g:
            raise HTTPException(status_code=404, detail="Slip gaji tidak ditemukan")

        is_owner = bool(user.employee_id and g.get("pegawai_id") == user.employee_id)
        if user.role == "viewer":
            raise HTTPException(status_code=403, detail="Akses read-only")
        if not is_owner and user.role not in ("admin", "kabid_sdm"):
            raise HTTPException(status_code=403, detail="Anda hanya dapat mengajukan komplain untuk slip gaji Anda sendiri")

        pesan = str(body.get("pesan") or "").strip()
        if len(pesan) < 5:
            raise HTTPException(status_code=400, detail="Isi keluhan/komplain gaji minimal 5 karakter")

        kategori = str(body.get("kategori") or "Ketidaksesuaian Nominal").strip() or "Ketidaksesuaian Nominal"
        emp = await db.employees.find_one({"id": g.get("pegawai_id")}, {"_id": 0}) or {}
        now_iso = datetime.now(timezone.utc).isoformat()
        doc = {
            "id": str(uuid.uuid4()),
            "gaji_id": gid,
            "pegawai_id": g.get("pegawai_id") or "",
            "pegawai_nama": emp.get("nama") or user.name or "",
            "pegawai_nip": emp.get("nip") or "",
            "pegawai_unit": emp.get("unit") or "",
            "bulan": g.get("bulan"),
            "tahun": g.get("tahun"),
            "jenis_slip": g.get("jenis") or "bulanan",
            "gaji_bersih": g.get("gaji_bersih", 0),
            "kategori": kategori,
            "pesan": pesan,
            "status": "open",
            "tanggapan": "",
            "created_by": user.user_id,
            "created_at": now_iso,
            "resolved_at": None,
            "resolved_by": "",
            "resolved_by_name": "",
        }
        await db.gaji_komplain.insert_one(doc)
        doc.pop("_id", None)
        return doc

    @router.get("/gaji/{gid}/komplain")
    async def list_gaji_komplain_by_slip(gid: str, user=Depends(current_user)):
        g = await db.gaji.find_one({"id": gid}, {"_id": 0, "id": 1, "pegawai_id": 1})
        if not g:
            raise HTTPException(status_code=404, detail="Slip gaji tidak ditemukan")
        is_owner = bool(user.employee_id and g.get("pegawai_id") == user.employee_id)
        if not is_owner and user.role not in ("admin", "kabid_sdm", "keuangan", "kabid_keuangan", "viewer"):
            raise HTTPException(status_code=403, detail="Tidak berhak mengakses komplain slip ini")
        return await db.gaji_komplain.find({"gaji_id": gid}, {"_id": 0}).sort("created_at", -1).to_list(100)

    @router.get("/gaji-komplain")
    async def list_all_gaji_komplain(
        status: Optional[str] = Query(None),
        user=Depends(current_user),
    ):
        q: Dict[str, Any] = {}
        if user.role not in ("admin", "kabid_sdm", "keuangan", "kabid_keuangan", "viewer"):
            if user.employee_id:
                q["pegawai_id"] = user.employee_id
            else:
                q["created_by"] = user.user_id
        if status and status != "all":
            q["status"] = status
        return await db.gaji_komplain.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)

    @router.get("/gaji-komplain/pending-count")
    async def gaji_komplain_pending_count(user=Depends(current_user)):
        if user.role not in ("kabid_sdm", "admin"):
            return {"count": 0}
        cnt = await db.gaji_komplain.count_documents({"status": "open"})
        return {"count": cnt}

    @router.post("/gaji-komplain/{kid}/resolve")
    async def resolve_gaji_komplain(kid: str, body: dict = None, user=Depends(require_approver)):
        existing = await db.gaji_komplain.find_one({"id": kid}, {"_id": 0})
        if not existing:
            raise HTTPException(status_code=404, detail="Komplain gaji tidak ditemukan")
        tanggapan = str((body or {}).get("tanggapan") or "").strip() or "Komplain gaji telah ditindaklanjuti dan diselesaikan."
        now_iso = datetime.now(timezone.utc).isoformat()
        await db.gaji_komplain.update_one(
            {"id": kid},
            {
                "$set": {
                    "status": "resolved",
                    "tanggapan": tanggapan,
                    "resolved_at": now_iso,
                    "resolved_by": user.user_id,
                    "resolved_by_name": user.name,
                }
            },
        )
        updated = await db.gaji_komplain.find_one({"id": kid}, {"_id": 0})
        return updated

    # =========================================================
    # 2. LAYANAN KEPEGAWAIAN
    # =========================================================
    @router.get("/layanan/types")
    async def get_layanan_types(user=Depends(current_user)):
        return [
            {
                "key": k,
                "label": v["label"],
                "require_attachment": v["require_attachment"],
                "attachment_hint": v["attachment_hint"],
            }
            for k, v in LAYANAN_TYPES.items()
        ]

    @router.post("/layanan/upload")
    async def upload_layanan_attachment(
        file: UploadFile = File(...),
        user=Depends(current_user),
    ):
        if user.role == "viewer":
            raise HTTPException(status_code=403, detail="Akses read-only")
        orig_name = os.path.basename(file.filename or "dokumen")
        ext = orig_name.rsplit(".", 1)[-1].lower() if "." in orig_name else ""
        if ext not in ALLOWED_UPLOAD_EXTS:
            raise HTTPException(status_code=400, detail="Format file harus JPG, PNG, WEBP, atau PDF")
        data = await file.read()
        if not data:
            raise HTTPException(status_code=400, detail="File kosong")
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=400, detail="Ukuran file maksimal 10 MB")
        path = f"{app_name}/layanan/{user.user_id}/{uuid.uuid4().hex}.{ext}"
        ctype = file.content_type or ("application/pdf" if ext == "pdf" else f"image/{ext}")
        res = put_object(path, data, ctype)
        return {
            "path": res["path"],
            "name": orig_name,
            "content_type": ctype,
            "size": len(data),
        }

    @router.post("/layanan")
    async def create_layanan(body: dict, user=Depends(current_user)):
        if user.role == "viewer":
            raise HTTPException(status_code=403, detail="Akses read-only")
        jenis = str(body.get("jenis") or "").strip()
        if jenis not in LAYANAN_TYPES:
            raise HTTPException(status_code=400, detail="Jenis layanan kepegawaian tidak valid")

        meta = LAYANAN_TYPES[jenis]
        attachments: List[Dict[str, Any]] = []
        for att in (body.get("attachments") or []):
            if isinstance(att, dict) and str(att.get("path") or "").strip():
                attachments.append({
                    "path": str(att["path"]).strip(),
                    "name": str(att.get("name") or "Lampiran").strip(),
                    "content_type": str(att.get("content_type") or "").strip(),
                })

        if meta["require_attachment"] and len(attachments) == 0:
            raise HTTPException(
                status_code=400,
                detail=f"{meta['label']} wajib mengunggah Kartu Keluarga (KK) atau bukti pendukung yang relevan (Akte/KTP).",
            )

        keterangan = str(body.get("keterangan") or "").strip()
        if len(keterangan) < 5:
            raise HTTPException(status_code=400, detail="Keterangan permohonan wajib diisi minimal 5 karakter")

        emp_id = user.employee_id or ""
        emp = await db.employees.find_one({"id": emp_id}, {"_id": 0}) if emp_id else None
        now = datetime.now(timezone.utc)
        doc = {
            "id": str(uuid.uuid4()),
            "jenis": jenis,
            "jenis_label": meta["label"],
            "pegawai_id": (emp or {}).get("id") or emp_id,
            "pegawai_nama": (emp or {}).get("nama") or user.name or "",
            "pegawai_nip": (emp or {}).get("nip") or "",
            "pegawai_unit": (emp or {}).get("unit") or "",
            "pegawai_jabatan": (emp or {}).get("jabatan") or "",
            "keterangan": keterangan,
            "attachments": attachments,
            "status": "pending_kabid",
            "sla_hari_kerja": 2,
            "estimasi_selesai": _compute_sla_deadline(now, 2),
            "komentar_kabid": "",
            "kabid_decided_by": "",
            "kabid_decided_by_name": "",
            "kabid_decided_at": None,
            "komentar_admin": "",
            "admin_decided_by": "",
            "admin_decided_by_name": "",
            "admin_decided_at": None,
            "created_by": user.user_id,
            "created_at": now.isoformat(),
            "updated_at": now.isoformat(),
        }
        await db.layanan_kepegawaian.insert_one(doc)
        doc.pop("_id", None)
        return doc

    @router.get("/layanan")
    async def list_layanan(
        status: Optional[str] = Query(None),
        jenis: Optional[str] = Query(None),
        user=Depends(current_user),
    ):
        q: Dict[str, Any] = {}
        if user.role not in ("admin", "kabid_sdm", "viewer"):
            if user.employee_id:
                q["$or"] = [{"pegawai_id": user.employee_id}, {"created_by": user.user_id}]
            else:
                q["created_by"] = user.user_id
        if status and status != "all":
            q["status"] = status
        if jenis and jenis != "all":
            q["jenis"] = jenis
        return await db.layanan_kepegawaian.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)

    @router.get("/layanan/pending-count")
    async def layanan_pending_count(user=Depends(current_user)):
        if user.role == "kabid_sdm":
            cnt = await db.layanan_kepegawaian.count_documents({"status": "pending_kabid"})
            return {"count": cnt, "stage": "kabid_sdm"}
        if user.role == "admin":
            cnt = await db.layanan_kepegawaian.count_documents({"status": "approved_kabid"})
            return {"count": cnt, "stage": "admin"}
        return {"count": 0, "stage": None}

    @router.post("/layanan/{lid}/decide-kabid")
    async def decide_layanan_kabid(lid: str, body: dict, user=Depends(current_user)):
        if user.role != "kabid_sdm":
            raise HTTPException(status_code=403, detail="Hanya Kabid SDM yang berhak menyetujui/menolak tahap ini")
        doc = await db.layanan_kepegawaian.find_one({"id": lid}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Permohonan layanan tidak ditemukan")
        if doc.get("status") != "pending_kabid":
            raise HTTPException(status_code=400, detail="Permohonan ini tidak sedang menunggu persetujuan Kabid SDM")

        approved = bool(body.get("approved", True))
        komentar = str(body.get("komentar") or "").strip()
        if not approved and not komentar:
            raise HTTPException(status_code=400, detail="Kolom komentar wajib diisi saat menolak permohonan")

        now_iso = datetime.now(timezone.utc).isoformat()
        next_status = "approved_kabid" if approved else "rejected"
        await db.layanan_kepegawaian.update_one(
            {"id": lid},
            {
                "$set": {
                    "status": next_status,
                    "komentar_kabid": komentar,
                    "kabid_decided_by": user.user_id,
                    "kabid_decided_by_name": user.name,
                    "kabid_decided_at": now_iso,
                    "updated_at": now_iso,
                }
            },
        )
        return await db.layanan_kepegawaian.find_one({"id": lid}, {"_id": 0})

    @router.post("/layanan/{lid}/process-admin")
    async def process_layanan_admin(lid: str, body: dict, user=Depends(current_user)):
        if user.role not in ("admin", "kabid_sdm"):
            raise HTTPException(status_code=403, detail="Hanya Admin SDM / Kabid SDM yang berhak memproses permohonan ini")
        doc = await db.layanan_kepegawaian.find_one({"id": lid}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Permohonan layanan tidak ditemukan")
        if doc.get("status") not in ("approved_kabid", "pending_kabid"):
            raise HTTPException(status_code=400, detail="Permohonan sudah diproses sebelumnya")

        approved = bool(body.get("approved", True))
        komentar = str(body.get("komentar") or "").strip()
        if not approved and not komentar:
            raise HTTPException(status_code=400, detail="Kolom komentar wajib diisi saat menolak permohonan")

        now_iso = datetime.now(timezone.utc).isoformat()
        next_status = "completed" if approved else "rejected"
        await db.layanan_kepegawaian.update_one(
            {"id": lid},
            {
                "$set": {
                    "status": next_status,
                    "komentar_admin": komentar,
                    "admin_decided_by": user.user_id,
                    "admin_decided_by_name": user.name,
                    "admin_decided_at": now_iso,
                    "updated_at": now_iso,
                }
            },
        )
        return await db.layanan_kepegawaian.find_one({"id": lid}, {"_id": 0})

    @router.delete("/layanan/{lid}")
    async def delete_layanan(lid: str, user=Depends(current_user)):
        doc = await db.layanan_kepegawaian.find_one({"id": lid}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Permohonan tidak ditemukan")
        own_pending = (doc.get("created_by") == user.user_id or (user.employee_id and doc.get("pegawai_id") == user.employee_id)) and doc.get("status") == "pending_kabid"
        if user.role not in ("admin", "kabid_sdm") and not own_pending:
            raise HTTPException(status_code=403, detail="Hanya permohonan yang masih menunggu yang dapat dibatalkan")
        await db.layanan_kepegawaian.delete_one({"id": lid})
        return {"ok": True}

    return router
