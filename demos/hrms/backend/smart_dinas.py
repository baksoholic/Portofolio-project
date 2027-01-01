"""DinasKu (Sistem Administrasi Perjalanan Dinas Digital) with Anti-Fake-GPS Security."""
from datetime import datetime, timedelta, timezone
import hashlib
import io
import math
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
from fastapi.responses import StreamingResponse
from PIL import ExifTags, Image
from pydantic import BaseModel, Field
import qrcode
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


WIB = timezone(timedelta(hours=7))


def _now_wib() -> datetime:
    return datetime.now(WIB)


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _dms_to_decimal(dms, ref: str) -> Optional[float]:
    try:
        def _val(x):
            return float(x[0]) / float(x[1]) if isinstance(x, tuple) else float(x)
        deg = _val(dms[0])
        minutes = _val(dms[1])
        sec = _val(dms[2])
        dec = deg + minutes / 60.0 + sec / 3600.0
        if str(ref).upper() in ("S", "W"):
            dec = -dec
        return round(dec, 7)
    except Exception:
        return None


def extract_image_security_meta(raw_bytes: bytes) -> dict:
    sha256 = hashlib.sha256(raw_bytes).hexdigest()
    meta = {
        "sha256": sha256,
        "exif_datetime": "",
        "exif_make": "",
        "exif_model": "",
        "exif_lat": None,
        "exif_lng": None,
        "has_exif": False,
    }
    try:
        img = Image.open(io.BytesIO(raw_bytes))
        exif_raw = img._getexif() if hasattr(img, "_getexif") else None
        if not exif_raw:
            return meta
        meta["has_exif"] = True
        tag_map = {ExifTags.TAGS.get(k, k): v for k, v in exif_raw.items()}
        meta["exif_make"] = str(tag_map.get("Make") or "").strip()[:60]
        meta["exif_model"] = str(tag_map.get("Model") or "").strip()[:60]
        dt_orig = tag_map.get("DateTimeOriginal") or tag_map.get("DateTime")
        if dt_orig:
            meta["exif_datetime"] = str(dt_orig).strip()
        gps_info = tag_map.get("GPSInfo")
        if isinstance(gps_info, dict):
            gps_named = {ExifTags.GPSTAGS.get(k, k): v for k, v in gps_info.items()}
            lat_dms = gps_named.get("GPSLatitude")
            lat_ref = gps_named.get("GPSLatitudeRef", "N")
            lng_dms = gps_named.get("GPSLongitude")
            lng_ref = gps_named.get("GPSLongitudeRef", "E")
            if lat_dms and lng_dms:
                meta["exif_lat"] = _dms_to_decimal(lat_dms, lat_ref)
                meta["exif_lng"] = _dms_to_decimal(lng_dms, lng_ref)
    except Exception:
        pass
    return meta


class GpsSampleIn(BaseModel):
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)
    accuracy: Optional[float] = None
    altitude: Optional[float] = None
    speed: Optional[float] = None
    heading: Optional[float] = None
    timestamp: Optional[int] = None  # epoch ms


class SmartDinasCreateIn(BaseModel):
    wilayah: str = Field("dalam_wilayah", pattern="^(dalam_wilayah|luar_wilayah)$")
    tujuan: str = Field(..., min_length=2, max_length=200)
    uraian_keperluan: str = Field(..., min_length=3, max_length=2000)
    lokasi_label: Optional[str] = ""
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)
    accuracy: Optional[float] = None
    gps_samples: List[GpsSampleIn] = []
    bukti_foto_path: str = Field(..., min_length=1)
    photo_sha256: Optional[str] = ""


class SmartDinasUpdateIn(BaseModel):
    wilayah: Optional[str] = Field(None, pattern="^(dalam_wilayah|luar_wilayah)$")
    tujuan: Optional[str] = Field(None, min_length=2, max_length=200)
    uraian_keperluan: Optional[str] = Field(None, min_length=3, max_length=2000)
    lokasi_label: Optional[str] = None
    lat: Optional[float] = Field(None, ge=-90, le=90)
    lng: Optional[float] = Field(None, ge=-180, le=180)
    accuracy: Optional[float] = None
    gps_samples: List[GpsSampleIn] = []
    bukti_foto_path: Optional[str] = None
    photo_sha256: Optional[str] = None


class ValidasiKsIn(BaseModel):
    decision: str = Field(..., pattern="^(valid|koreksi)$")
    catatan: Optional[str] = ""


class DraftLaporanIn(BaseModel):
    ringkasan_hasil: str = Field(..., min_length=5, max_length=4000)
    catatan_tambahan: Optional[str] = ""
    submit_for_approval: bool = True


class VerifikasiKeuanganIn(BaseModel):
    decision: str = Field(..., pattern="^(valid|koreksi)$")
    catatan: Optional[str] = ""


def _evaluate_gps_security(
    *,
    lat: float,
    lng: float,
    accuracy: Optional[float],
    samples: List[GpsSampleIn],
    photo_meta: Optional[dict],
    prev_trip: Optional[dict],
    same_coord_trip: Optional[dict],
    now_dt: datetime,
    client_ip: str,
    user_agent: str,
) -> dict:
    anomalies = []
    score = 100

    if abs(lat) < 0.0001 and abs(lng) < 0.0001:
        anomalies.append({"code": "INVALID_NULL_ISLAND", "severity": "high", "message": "Koordinat (0, 0) tidak valid"})
        score -= 60

    if accuracy is None or accuracy <= 0:
        anomalies.append({"code": "SUSPICIOUS_ZERO_ACCURACY", "severity": "medium", "message": "Akurasi GPS tidak tersedia atau bernilai 0"})
        score -= 20
    elif accuracy > 150:
        anomalies.append({"code": "LOW_ACCURACY", "severity": "medium", "message": f"Akurasi GPS rendah ({round(accuracy)} m > 150 m)"})
        score -= 15

    # Check multi-sample spoofing patterns (static exact coordinates & stale timestamp)
    if len(samples) >= 2:
        coords_set = {(round(s.lat, 8), round(s.lng, 8)) for s in samples}
        no_motion_telemetry = all(s.altitude is None and s.speed is None for s in samples)
        exact_int_acc = all(s.accuracy is not None and float(s.accuracy).is_integer() and s.accuracy in (0, 1, 5, 10) for s in samples)
        if len(coords_set) == 1 and no_motion_telemetry and exact_int_acc:
            anomalies.append({
                "code": "STATIC_MOCK_SIGNAL",
                "severity": "high",
                "message": "Sinyal GPS identik tanpa jitter/telemetri ketinggian (indikasi ekstensi/Fake GPS)",
            })
            score -= 30
    elif len(samples) == 0:
        anomalies.append({"code": "NO_MULTI_SAMPLE", "severity": "low", "message": "Sampel verifikasi multi-titik GPS tidak lengkap"})
        score -= 10

    now_ms = int(now_dt.timestamp() * 1000)
    for s in samples:
        if s.timestamp and abs(now_ms - s.timestamp) > 120_000:
            anomalies.append({"code": "STALE_GPS_TIMESTAMP", "severity": "medium", "message": "Timestamp GPS lebih dari 2 menit dari waktu server"})
            score -= 15
            break

    # Impossible travel / teleportation check against previous trip
    if prev_trip and prev_trip.get("lat") is not None and prev_trip.get("lng") is not None:
        try:
            prev_dt = datetime.fromisoformat(str(prev_trip["created_at"]))
            if prev_dt.tzinfo is None:
                prev_dt = prev_dt.replace(tzinfo=timezone.utc)
            hours_diff = max((now_dt.astimezone(timezone.utc) - prev_dt.astimezone(timezone.utc)).total_seconds() / 3600.0, 0.001)
            dist_km = _haversine_km(float(prev_trip["lat"]), float(prev_trip["lng"]), lat, lng)
            speed_kmh = dist_km / hours_diff
            if dist_km > 5.0 and speed_kmh > 250.0:
                anomalies.append({
                    "code": "ANOMALY_TELEPORT",
                    "severity": "high",
                    "message": f"Perpindahan tidak wajar: {dist_km:.1f} km dalam {hours_diff*60:.0f} menit ({speed_kmh:.0f} km/jam)",
                })
                score -= 40
        except Exception:
            pass

    if same_coord_trip:
        anomalies.append({
            "code": "REPEATED_EXACT_COORDS",
            "severity": "low",
            "message": f"Koordinat persis sama dengan perjalanan tanggal {same_coord_trip.get('tanggal_server', '-')}",
        })
        score -= 10

    # Photo EXIF cross-check
    if photo_meta:
        if photo_meta.get("exif_lat") is not None and photo_meta.get("exif_lng") is not None:
            exif_dist = _haversine_km(lat, lng, float(photo_meta["exif_lat"]), float(photo_meta["exif_lng"]))
            if exif_dist > 1.5:
                anomalies.append({
                    "code": "EXIF_GPS_MISMATCH",
                    "severity": "high",
                    "message": f"Lokasi EXIF foto berbeda {exif_dist:.1f} km dari GPS perangkat",
                })
                score -= 40
        dt_str = photo_meta.get("exif_datetime") or ""
        if dt_str:
            try:
                exif_dt = datetime.strptime(dt_str[:19], "%Y:%m:%d %H:%M:%S").replace(tzinfo=WIB)
                age_hours = abs((now_dt - exif_dt).total_seconds()) / 3600.0
                if age_hours > 24:
                    anomalies.append({
                        "code": "OLD_PHOTO_EXIF",
                        "severity": "medium",
                        "message": f"Foto bukti diambil {age_hours:.0f} jam yang lalu (EXIF: {dt_str})",
                    })
                    score -= 25
            except Exception:
                pass

    score = max(0, min(100, score))
    risk_level = "low" if score >= 80 else ("medium" if score >= 50 else "high")
    return {
        "trust_score": score,
        "risk_level": risk_level,
        "anomalies": anomalies,
        "sample_count": len(samples),
        "client_ip": client_ip,
        "user_agent": user_agent[:200],
        "photo_exif": {
            "has_exif": bool((photo_meta or {}).get("has_exif")),
            "make": (photo_meta or {}).get("exif_make", ""),
            "model": (photo_meta or {}).get("exif_model", ""),
            "datetime": (photo_meta or {}).get("exif_datetime", ""),
            "exif_lat": (photo_meta or {}).get("exif_lat"),
            "exif_lng": (photo_meta or {}).get("exif_lng"),
        },
    }


def create_smart_dinas_router(db, *, get_current_user, put_object, app_name: str):
    router = APIRouter(prefix="/api/smart-dinas", tags=["smart-dinas"])

    async def _is_ks_for_trip(user, trip: dict) -> bool:
        if user.role == "kabid_sdm":
            return True
        emp = await db.employees.find_one({"id": trip.get("pegawai_id")}, {"_id": 0, "atasan_langsung": 1, "unit": 1})
        if emp and user.employee_id and emp.get("atasan_langsung") == user.employee_id:
            return True
        if user.role == "kepala_unit" or user.employee_scope == "unit":
            if emp and (emp.get("unit") or "").strip() and (emp.get("unit") or "").strip() == (user.unit or "").strip():
                return True
        return False

    def _is_finance(user) -> bool:
        return user.role in ("keuangan", "kabid_keuangan")

    @router.post("/upload-bukti")
    async def upload_bukti_foto(file: UploadFile = File(...), user=Depends(get_current_user)):
        ext = (file.filename or "img").rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else ""
        if ext not in ("jpg", "jpeg", "png", "webp"):
            raise HTTPException(status_code=400, detail="Bukti foto harus berformat JPG, PNG, atau WEBP")
        data = await file.read()
        if len(data) > 8 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Ukuran foto maksimal 8 MB")
        meta = extract_image_security_meta(data)
        dup = await db.perjalanan_dinas.find_one({"photo_sha256": meta["sha256"]}, {"_id": 0, "id": 1, "tanggal_server": 1})
        if dup:
            raise HTTPException(
                status_code=400,
                detail=f"Foto bukti ini sudah pernah digunakan pada perjalanan dinas tanggal {dup.get('tanggal_server', '-')}. Wajib gunakan foto kegiatan terbaru.",
            )
        path = f"{app_name}/smart_dinas/{uuid.uuid4().hex}.{ext}"
        res = put_object(path, data, file.content_type or f"image/{ext}")
        await db.smart_dinas_photo_meta.update_one(
            {"sha256": meta["sha256"]},
            {"$set": {**meta, "path": res["path"], "uploaded_by": user.user_id, "uploaded_at": datetime.now(timezone.utc).isoformat()}},
            upsert=True,
        )
        return {"path": res["path"], "sha256": meta["sha256"], "exif": meta}

    @router.get("")
    async def list_perjalanan_dinas(
        status: Optional[str] = Query(None),
        wilayah: Optional[str] = Query(None),
        tanggal: Optional[str] = Query(None),
        user=Depends(get_current_user),
    ):
        q: dict = {}
        if status and status != "all":
            q["status"] = status
        if wilayah and wilayah != "all":
            q["wilayah"] = wilayah
        if tanggal:
            q["tanggal_server"] = tanggal

        if user.role in ("kabid_sdm", "admin", "viewer", "keuangan", "kabid_keuangan"):
            pass
        elif user.role == "kepala_unit" or user.employee_scope == "unit":
            unit_emps = await db.employees.find({"unit": user.unit or "-"}, {"_id": 0, "id": 1}).to_list(1000)
            allowed_ids = list({e["id"] for e in unit_emps} | ({user.employee_id} if user.employee_id else set()))
            q["pegawai_id"] = {"$in": allowed_ids}
        else:
            subs = await db.employees.find({"atasan_langsung": user.employee_id or "-"}, {"_id": 0, "id": 1}).to_list(1000)
            allowed_ids = list({s["id"] for s in subs} | ({user.employee_id} if user.employee_id else set()))
            q["pegawai_id"] = {"$in": allowed_ids}

        docs = await db.perjalanan_dinas.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
        return docs

    @router.get("/dashboard")
    async def smart_dinas_dashboard(user=Depends(get_current_user)):
        docs = await list_perjalanan_dinas(user=user)
        return {
            "total": len(docs),
            "dalam_wilayah": sum(1 for d in docs if d.get("wilayah") == "dalam_wilayah"),
            "luar_wilayah": sum(1 for d in docs if d.get("wilayah") == "luar_wilayah"),
            "menunggu_validasi_ks": sum(1 for d in docs if d.get("status") == "menunggu_validasi_ks"),
            "koreksi": sum(1 for d in docs if d.get("status") == "koreksi"),
            "menunggu_verifikasi_keuangan": sum(1 for d in docs if d.get("status") == "menunggu_verifikasi_keuangan"),
            "selesai": sum(1 for d in docs if d.get("status") == "selesai"),
            "risiko_gps_tinggi": sum(1 for d in docs if (d.get("gps_security") or {}).get("risk_level") == "high"),
            "terbaru": docs[:8],
        }

    @router.post("", status_code=201)
    async def create_perjalanan_dinas(body: SmartDinasCreateIn, request: Request, user=Depends(get_current_user)):
        if not user.employee_id:
            raise HTTPException(status_code=400, detail="Akun pengguna belum terhubung ke data pegawai")
        emp = await db.employees.find_one({"id": user.employee_id}, {"_id": 0, "id": 1, "nama": 1, "nip": 1, "unit": 1, "jabatan": 1})
        if not emp:
            raise HTTPException(status_code=404, detail="Data pegawai tidak ditemukan")

        now_dt = _now_wib()
        tanggal_server = now_dt.date().isoformat()
        photo_meta = None
        if body.photo_sha256:
            dup = await db.perjalanan_dinas.find_one({"photo_sha256": body.photo_sha256}, {"_id": 0, "id": 1})
            if dup:
                raise HTTPException(status_code=400, detail="Foto bukti sudah pernah digunakan pada pengajuan lain")
            photo_meta = await db.smart_dinas_photo_meta.find_one({"sha256": body.photo_sha256}, {"_id": 0})

        prev_trips = await db.perjalanan_dinas.find(
            {"pegawai_id": emp["id"]}, {"_id": 0, "lat": 1, "lng": 1, "created_at": 1, "tanggal_server": 1}
        ).sort("created_at", -1).to_list(1)
        prev_trip = prev_trips[0] if prev_trips else None

        same_coord = await db.perjalanan_dinas.find_one({
            "pegawai_id": emp["id"],
            "tanggal_server": {"$ne": tanggal_server},
            "lat": {"$gte": body.lat - 0.000005, "$lte": body.lat + 0.000005},
            "lng": {"$gte": body.lng - 0.000005, "$lte": body.lng + 0.000005},
        }, {"_id": 0, "tanggal_server": 1})

        client_ip = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "") or "").split(",")[0].strip()
        user_agent = request.headers.get("user-agent", "")
        gps_security = _evaluate_gps_security(
            lat=body.lat,
            lng=body.lng,
            accuracy=body.accuracy,
            samples=body.gps_samples,
            photo_meta=photo_meta,
            prev_trip=prev_trip,
            same_coord_trip=same_coord,
            now_dt=now_dt,
            client_ip=client_ip,
            user_agent=user_agent,
        )

        trip_id = str(uuid.uuid4())
        doc = {
            "id": trip_id,
            "nomor_surat": f"SD/{now_dt.strftime('%Y%m')}/{trip_id[:6].upper()}",
            "pegawai_id": emp["id"],
            "pegawai_nama": emp.get("nama", ""),
            "pegawai_nip": emp.get("nip", ""),
            "unit": emp.get("unit", ""),
            "jabatan": emp.get("jabatan", ""),
            "tanggal_server": tanggal_server,
            "waktu_server": now_dt.strftime("%H:%M:%S WIB"),
            "wilayah": body.wilayah,
            "tujuan": body.tujuan.strip(),
            "uraian_keperluan": body.uraian_keperluan.strip(),
            "lokasi_label": (body.lokasi_label or "").strip(),
            "lat": round(body.lat, 7),
            "lng": round(body.lng, 7),
            "accuracy": body.accuracy,
            "gps_security": gps_security,
            "bukti_foto_path": body.bukti_foto_path.strip(),
            "photo_sha256": body.photo_sha256 or "",
            "status": "menunggu_validasi_ks",
            "koreksi_note": "",
            "ks_validated_by": "",
            "ks_validated_name": "",
            "ks_validated_at": "",
            "laporan": None,
            "ks_laporan_approved_by": "",
            "ks_laporan_approved_name": "",
            "ks_laporan_approved_at": "",
            "keuangan_verified_by": "",
            "keuangan_verified_name": "",
            "keuangan_verified_at": "",
            "keuangan_note": "",
            "created_at": now_dt.isoformat(),
            "updated_at": now_dt.isoformat(),
        }
        await db.perjalanan_dinas.insert_one(doc)
        doc.pop("_id", None)
        return doc

    @router.put("/{trip_id}")
    async def update_koreksi_perjalanan_dinas(trip_id: str, body: SmartDinasUpdateIn, request: Request, user=Depends(get_current_user)):
        trip = await db.perjalanan_dinas.find_one({"id": trip_id}, {"_id": 0})
        if not trip:
            raise HTTPException(status_code=404, detail="Data perjalanan dinas tidak ditemukan")
        if trip.get("pegawai_id") != user.employee_id and user.role != "kabid_sdm":
            raise HTTPException(status_code=403, detail="Tidak berhak mengubah pengajuan ini")
        if trip.get("status") != "koreksi":
            raise HTTPException(status_code=400, detail="Hanya pengajuan berstatus Koreksi yang dapat diperbaiki")

        now_dt = _now_wib()
        updates: dict = {"status": "menunggu_validasi_ks", "updated_at": now_dt.isoformat()}
        if body.wilayah:
            updates["wilayah"] = body.wilayah
        if body.tujuan:
            updates["tujuan"] = body.tujuan.strip()
        if body.uraian_keperluan:
            updates["uraian_keperluan"] = body.uraian_keperluan.strip()
        if body.lokasi_label is not None:
            updates["lokasi_label"] = body.lokasi_label.strip()
        if body.bukti_foto_path:
            updates["bukti_foto_path"] = body.bukti_foto_path.strip()
        if body.photo_sha256:
            updates["photo_sha256"] = body.photo_sha256
        if body.lat is not None and body.lng is not None:
            updates["lat"] = round(body.lat, 7)
            updates["lng"] = round(body.lng, 7)
            updates["accuracy"] = body.accuracy
            photo_meta = await db.smart_dinas_photo_meta.find_one({"sha256": updates.get("photo_sha256", trip.get("photo_sha256"))}, {"_id": 0})
            client_ip = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "") or "").split(",")[0].strip()
            updates["gps_security"] = _evaluate_gps_security(
                lat=body.lat,
                lng=body.lng,
                accuracy=body.accuracy,
                samples=body.gps_samples,
                photo_meta=photo_meta,
                prev_trip=None,
                same_coord_trip=None,
                now_dt=now_dt,
                client_ip=client_ip,
                user_agent=request.headers.get("user-agent", ""),
            )

        await db.perjalanan_dinas.update_one({"id": trip_id}, {"$set": updates})
        return await db.perjalanan_dinas.find_one({"id": trip_id}, {"_id": 0})

    @router.post("/{trip_id}/validasi-ks")
    async def validasi_ks(trip_id: str, body: ValidasiKsIn, user=Depends(get_current_user)):
        trip = await db.perjalanan_dinas.find_one({"id": trip_id}, {"_id": 0})
        if not trip:
            raise HTTPException(status_code=404, detail="Data perjalanan dinas tidak ditemukan")
        if not await _is_ks_for_trip(user, trip):
            raise HTTPException(status_code=403, detail="Validasi hanya dapat dilakukan oleh Kepala Sekolah / Atasan Langsung")
        if trip.get("status") != "menunggu_validasi_ks":
            raise HTTPException(status_code=400, detail="Status pengajuan bukan menunggu validasi Kepala Sekolah")
        if body.decision == "koreksi" and not (body.catatan or "").strip():
            raise HTTPException(status_code=400, detail="Catatan koreksi wajib diisi jika meminta perbaikan")

        now_iso = _now_wib().isoformat()
        new_status = "valid" if body.decision == "valid" else "koreksi"
        await db.perjalanan_dinas.update_one(
            {"id": trip_id},
            {"$set": {
                "status": new_status,
                "koreksi_note": (body.catatan or "").strip(),
                "ks_validated_by": user.user_id,
                "ks_validated_name": user.name,
                "ks_validated_at": now_iso,
                "updated_at": now_iso,
            }},
        )
        return await db.perjalanan_dinas.find_one({"id": trip_id}, {"_id": 0})

    @router.post("/{trip_id}/laporan")
    async def simpan_laporan(trip_id: str, body: DraftLaporanIn, user=Depends(get_current_user)):
        trip = await db.perjalanan_dinas.find_one({"id": trip_id}, {"_id": 0})
        if not trip:
            raise HTTPException(status_code=404, detail="Data perjalanan dinas tidak ditemukan")
        if trip.get("pegawai_id") != user.employee_id and user.role != "kabid_sdm":
            raise HTTPException(status_code=403, detail="Tidak berhak menyusun laporan perjalanan ini")
        if trip.get("status") not in ("valid", "draft_laporan"):
            raise HTTPException(status_code=400, detail="Perjalanan dinas harus berstatus Valid sebelum menyusun laporan")

        now_iso = _now_wib().isoformat()
        new_status = "menunggu_persetujuan_ks" if body.submit_for_approval else "draft_laporan"
        await db.perjalanan_dinas.update_one(
            {"id": trip_id},
            {"$set": {
                "status": new_status,
                "laporan": {
                    "ringkasan_hasil": body.ringkasan_hasil.strip(),
                    "catatan_tambahan": (body.catatan_tambahan or "").strip(),
                    "updated_at": now_iso,
                },
                "updated_at": now_iso,
            }},
        )
        return await db.perjalanan_dinas.find_one({"id": trip_id}, {"_id": 0})

    @router.post("/{trip_id}/setujui-laporan")
    async def setujui_laporan_ks(trip_id: str, user=Depends(get_current_user)):
        trip = await db.perjalanan_dinas.find_one({"id": trip_id}, {"_id": 0})
        if not trip:
            raise HTTPException(status_code=404, detail="Data perjalanan dinas tidak ditemukan")
        if not await _is_ks_for_trip(user, trip):
            raise HTTPException(status_code=403, detail="Persetujuan laporan khusus Kepala Sekolah / Atasan Langsung")
        if trip.get("status") != "menunggu_persetujuan_ks":
            raise HTTPException(status_code=400, detail="Laporan belum diajukan untuk persetujuan Kepala Sekolah")

        now_iso = _now_wib().isoformat()
        await db.perjalanan_dinas.update_one(
            {"id": trip_id},
            {"$set": {
                "status": "menunggu_verifikasi_keuangan",
                "ks_laporan_approved_by": user.user_id,
                "ks_laporan_approved_name": user.name,
                "ks_laporan_approved_at": now_iso,
                "updated_at": now_iso,
            }},
        )
        return await db.perjalanan_dinas.find_one({"id": trip_id}, {"_id": 0})

    @router.post("/{trip_id}/verifikasi-keuangan")
    async def verifikasi_keuangan(trip_id: str, body: VerifikasiKeuanganIn, user=Depends(get_current_user)):
        trip = await db.perjalanan_dinas.find_one({"id": trip_id}, {"_id": 0})
        if not trip:
            raise HTTPException(status_code=404, detail="Data perjalanan dinas tidak ditemukan")
        if not _is_finance(user):
            raise HTTPException(status_code=403, detail="Verifikasi khusus Biro Keuangan")
        if trip.get("status") != "menunggu_verifikasi_keuangan":
            raise HTTPException(status_code=400, detail="Laporan belum disetujui Kepala Sekolah")

        now_iso = _now_wib().isoformat()
        new_status = "selesai" if body.decision == "valid" else "draft_laporan"
        await db.perjalanan_dinas.update_one(
            {"id": trip_id},
            {"$set": {
                "status": new_status,
                "keuangan_verified_by": user.user_id,
                "keuangan_verified_name": user.name,
                "keuangan_verified_at": now_iso,
                "keuangan_note": (body.catatan or "").strip(),
                "updated_at": now_iso,
            }},
        )
        return await db.perjalanan_dinas.find_one({"id": trip_id}, {"_id": 0})

    @router.get("/{trip_id}/pdf")
    async def export_smart_dinas_pdf(trip_id: str, user=Depends(get_current_user)):
        trip = await db.perjalanan_dinas.find_one({"id": trip_id}, {"_id": 0})
        if not trip:
            raise HTTPException(status_code=404, detail="Data perjalanan dinas tidak ditemukan")
        if trip.get("status") != "selesai":
            raise HTTPException(status_code=400, detail="PDF Final hanya tersedia setelah diverifikasi Biro Keuangan")

        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=A4)
        w, h = A4
        m = 18 * mm
        y = h - m

        c.setFillColor(colors.HexColor("#047857"))
        c.rect(m, y - 16 * mm, w - 2 * m, 16 * mm, fill=1, stroke=0)
        c.setFillColor(colors.white)
        c.setFont("Helvetica-Bold", 13)
        c.drawString(m + 5 * mm, y - 7 * mm, "LAPORAN PERJALANAN DINAS (DINASKU)")
        c.setFont("Helvetica", 9)
        c.drawString(m + 5 * mm, y - 12.5 * mm, f"No: {trip.get('nomor_surat', '-')}  |  Status: VALID & TERVERIFIKASI")

        y -= 24 * mm
        c.setFillColor(colors.HexColor("#0F172A"))
        rows = [
            ("Nama Pegawai", f"{trip.get('pegawai_nama', '-')} ({trip.get('pegawai_nip', '-')})"),
            ("Unit / Jabatan", f"{trip.get('unit', '-')} / {trip.get('jabatan', '-')}"),
            ("Tanggal & Waktu Server", f"{trip.get('tanggal_server', '-')} {trip.get('waktu_server', '')}"),
            ("Kategori Wilayah", "Luar Wilayah" if trip.get("wilayah") == "luar_wilayah" else "Dalam Wilayah (Unit A)"),
            ("Tujuan", trip.get("tujuan", "-")),
            ("Koordinat GPS", f"{trip.get('lat')}, {trip.get('lng')} (Akurasi: {trip.get('accuracy') or '-'} m)"),
            ("GPS Trust Score", f"{(trip.get('gps_security') or {}).get('trust_score', 0)}/100 ({(trip.get('gps_security') or {}).get('risk_level', '-').upper()})"),
        ]
        for label, val in rows:
            c.setFont("Helvetica-Bold", 9)
            c.drawString(m, y, label)
            c.setFont("Helvetica", 9)
            c.drawString(m + 45 * mm, y, f": {val}")
            y -= 6.5 * mm

        y -= 4 * mm
        c.setFont("Helvetica-Bold", 10)
        c.drawString(m, y, "Uraian Keperluan:")
        y -= 5 * mm
        c.setFont("Helvetica", 9)
        c.drawString(m, y, str(trip.get("uraian_keperluan", "-"))[:110])

        y -= 10 * mm
        c.setFont("Helvetica-Bold", 10)
        c.drawString(m, y, "Ringkasan Hasil Laporan:")
        y -= 5 * mm
        c.setFont("Helvetica", 9)
        lap = trip.get("laporan") or {}
        c.drawString(m, y, str(lap.get("ringkasan_hasil", "-"))[:110])

        y -= 16 * mm
        c.setFont("Helvetica-Bold", 9)
        c.drawString(m, y, f"Disetujui Kepala Sekolah: {trip.get('ks_laporan_approved_name', '-')}")
        c.drawString(m + 85 * mm, y, f"Diverifikasi Biro Keuangan: {trip.get('keuangan_verified_name', '-')}")

        qr = qrcode.make(f"DINASKU|{trip.get('id')}|{trip.get('nomor_surat')}|{trip.get('tanggal_server')}")
        qr_buf = io.BytesIO()
        qr.save(qr_buf, format="PNG")
        qr_buf.seek(0)
        c.drawImage(ImageReader(qr_buf), w - m - 26 * mm, m, width=26 * mm, height=26 * mm)

        c.showPage()
        c.save()
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=DinasKu_{trip.get('nomor_surat', trip_id).replace('/', '_')}.pdf"},
        )

    return router
