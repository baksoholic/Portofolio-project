from datetime import datetime, timezone
import csv
import io
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from pydantic import BaseModel, Field


# ---------- Pydantic Schemas ----------
class AbkTaskIn(BaseModel):
    task_name: str
    output_unit: str
    norm_time_minutes: float = Field(..., ge=0)
    annual_volume: float = Field(..., ge=0)
    sort_order: Optional[int] = None


class AbkAssessmentCreate(BaseModel):
    employee_id: str
    period: str
    effective_hours_per_year: float = Field(1250.0, gt=0)
    notes: Optional[str] = ""
    tasks: List[AbkTaskIn] = []


class AbkAssessmentUpdate(BaseModel):
    employee_id: str
    period: str
    effective_hours_per_year: float = Field(1250.0, gt=0)
    notes: Optional[str] = ""
    tasks: List[AbkTaskIn] = []


class AbkDuplicateRequest(BaseModel):
    period: Optional[str] = None
    employee_id: Optional[str] = None


# ---------- Calculation Helper ----------
def calculate_abk_metrics(tasks: List[AbkTaskIn], effective_hours_per_year: float) -> dict:
    if effective_hours_per_year <= 0:
        raise HTTPException(status_code=400, detail="Jam kerja efektif per tahun harus lebih dari 0")

    computed_tasks = []
    total_minutes = 0.0
    for idx, t in enumerate(tasks):
        name = (t.task_name or "").strip()
        unit = (t.output_unit or "").strip()
        if not name:
            raise HTTPException(status_code=400, detail=f"Uraian tugas baris #{idx + 1} wajib diisi")
        if not unit:
            raise HTTPException(status_code=400, detail=f"Satuan hasil baris #{idx + 1} wajib diisi")
        norm = float(t.norm_time_minutes or 0)
        vol = float(t.annual_volume or 0)
        if norm < 0 or vol < 0:
            raise HTTPException(status_code=400, detail=f"Norma waktu dan volume baris #{idx + 1} tidak boleh negatif")
        task_total = round(norm * vol, 2)
        total_minutes += task_total
        computed_tasks.append({
            "task_name": name,
            "output_unit": unit,
            "norm_time_minutes": norm,
            "annual_volume": vol,
            "total_minutes": task_total,
            "sort_order": t.sort_order if t.sort_order is not None else idx + 1,
        })

    total_minutes = round(total_minutes, 2)
    total_hours = round(total_minutes / 60.0, 2)
    raw_fte = (total_minutes / 60.0) / float(effective_hours_per_year)
    fte_score = round(raw_fte, 2)

    if raw_fte < 0.85:
        status_label = "Kurang"
    elif raw_fte <= 1.15:
        status_label = "Ideal"
    else:
        status_label = "Berlebih"

    return {
        "tasks": computed_tasks,
        "total_workload_minutes": total_minutes,
        "total_workload_hours": total_hours,
        "fte_score": fte_score,
        "status_label": status_label,
    }


# ---------- Seeder Data ----------
ABK_TEMPLATE_SEED_DATA = [
    {
        "code": "GURU_STANDAR",
        "name": "Template Standar Guru (Wali Kelas / Guru Mapel)",
        "description": "Template standar uraian tugas dan norma waktu untuk Guru Wali Kelas / Guru Mata Pelajaran dalam 1 tahun ajaran.",
        "is_active": True,
        "tasks": [
            ("Menyusun perangkat ajar (Prota, Promes, ATP/Silabus, Modul Ajar/RPP)", "Dokumen / Semester", 300, 4),
            ("Melaksanakan kegiatan pembelajaran tatap muka (asumsi 24 JP/minggu × 36 minggu)", "JP (40 menit)", 40, 864),
            ("Menyiapkan media, alat peraga, dan materi pembelajaran harian", "Pertemuan / Hari", 20, 180),
            ("Membuat soal evaluasi, asesmen formatif/sumatif, dan rubrik penilaian", "Paket Soal", 120, 16),
            ("Memeriksa, menilai, dan mengolah nilai tugas/ulangan siswa", "Kelas / Minggu", 60, 36),
            ("Mengisi rapor, deskripsi perkembangan siswa, dan administrasi kelas", "Rapor / Siswa", 30, 56),
            ("Bimbingan konseling, komunikasi orang tua, & pendampingan siswa", "Kasus / Minggu", 45, 36),
            ("Rapat koordinasi unit, briefing pagi, evaluasi akademik, dan rapat Yayasan", "Kegiatan / Rapat", 90, 48),
            ("Pembinaan kegiatan ekstrakurikuler, pembiasaan ibadah/karakter, & piket sekolah", "Minggu Efektif", 120, 36),
            ("Pengembangan diri, pelatihan guru / LMS, dan kegiatan kepanitiaan sekolah", "Kegiatan", 240, 10),
        ],
    },
    {
        "code": "STAF_TU_STANDAR",
        "name": "Template Standar Staf TU / Administrasi Unit",
        "description": "Template standar uraian tugas dan norma waktu untuk Staf Tata Usaha / Administrasi Unit dalam 1 tahun kerja.",
        "is_active": True,
        "tasks": [
            ("Layanan administrasi surat-menyurat (masuk/keluar), arsip, & penomoran dokumen", "Surat / Dokumen", 15, 600),
            ("Pengelolaan dan pemutakhiran data pokok siswa/guru (Dapodik/EMIS & HRMS)", "Bulan", 300, 12),
            ("Rekapitulasi absensi harian siswa dan pegawai serta laporan bulanan ke SDM", "Hari Kerja", 20, 240),
            ("Pelayanan tamu, orang tua siswa, telepon, dan komunikasi WhatsApp unit", "Hari Kerja", 45, 240),
            ("Administrasi keuangan ringan, tagihan SPP/kegiatan, dan rekap bukti kas", "Transaksi / Minggu", 120, 48),
            ("Pengelolaan logistik, ATK, inventaris/aset unit, & pelabelan barang", "Bulan", 240, 12),
            ("Pencetakan, penggandaan, dan distribusi dokumen ujian/edaran/sertifikat", "Paket Kegiatan", 180, 16),
            ("Persiapan administrasi & operasional kegiatan sekolah (PPDB, rapat, asesmen)", "Kegiatan", 360, 12),
            ("Rapat koordinasi internal unit dan pelaporan rutin ke Kepala Unit", "Rapat", 60, 48),
            ("Penyusunan laporan pertanggungjawaban (LPJ) & arsip akhir semester/tahun", "Dokumen", 480, 4),
        ],
    },
]


async def ensure_abk_indexes_and_seed(db) -> dict:
    """Create MongoDB indexes for ABK collections and idempotently seed standard templates."""
    await db.abk_assessments.create_index("id", unique=True)
    await db.abk_assessments.create_index([("employee_id", 1), ("period", 1)])
    await db.abk_assessments.create_index([("unit", 1), ("period", 1)])
    await db.abk_assessments.create_index([("updated_at", -1)])

    await db.abk_tasks.create_index("id", unique=True)
    await db.abk_tasks.create_index([("abk_assessment_id", 1), ("sort_order", 1)])

    await db.abk_templates.create_index("id", unique=True)
    await db.abk_templates.create_index("code", unique=True)

    await db.abk_template_tasks.create_index("id", unique=True)
    await db.abk_template_tasks.create_index([("abk_template_id", 1), ("sort_order", 1)])

    now = datetime.now(timezone.utc).isoformat()
    seeded_templates = 0
    seeded_tasks = 0

    for tpl in ABK_TEMPLATE_SEED_DATA:
        existing = await db.abk_templates.find_one({"code": tpl["code"]}, {"_id": 0})
        if existing:
            tpl_id = existing["id"]
            existing_task_count = await db.abk_template_tasks.count_documents({"abk_template_id": tpl_id})
            if existing_task_count == 0:
                task_docs = []
                for idx, (t_name, o_unit, norm, vol) in enumerate(tpl["tasks"], start=1):
                    task_docs.append({
                        "id": str(uuid.uuid4()),
                        "abk_template_id": tpl_id,
                        "task_name": t_name,
                        "output_unit": o_unit,
                        "norm_time_minutes": float(norm),
                        "annual_volume": float(vol),
                        "sort_order": idx,
                    })
                if task_docs:
                    await db.abk_template_tasks.insert_many(task_docs)
                    seeded_tasks += len(task_docs)
            continue

        tpl_id = str(uuid.uuid4())
        await db.abk_templates.insert_one({
            "id": tpl_id,
            "code": tpl["code"],
            "name": tpl["name"],
            "description": tpl["description"],
            "is_active": tpl["is_active"],
            "created_at": now,
            "updated_at": now,
        })
        seeded_templates += 1

        task_docs = []
        for idx, (t_name, o_unit, norm, vol) in enumerate(tpl["tasks"], start=1):
            task_docs.append({
                "id": str(uuid.uuid4()),
                "abk_template_id": tpl_id,
                "task_name": t_name,
                "output_unit": o_unit,
                "norm_time_minutes": float(norm),
                "annual_volume": float(vol),
                "sort_order": idx,
            })
        if task_docs:
            await db.abk_template_tasks.insert_many(task_docs)
            seeded_tasks += len(task_docs)

    return {"seeded_templates": seeded_templates, "seeded_tasks": seeded_tasks}


# ---------- Router Factory ----------
def create_abk_router(db, *, require_abk_access):
    router = APIRouter(prefix="/api/abk", tags=["ABK"])

    def _allowed_units(user) -> list[str]:
        units = [str(u).strip() for u in (getattr(user, "allowed_units", None) or []) if str(u).strip()]
        if units:
            return list(dict.fromkeys(units))
        u = (getattr(user, "unit", None) or "").strip()
        return [u] if u else []

    def _effective_unit_filter(user, requested_unit: Optional[str]):
        if user.abk_scope == "unit":
            allowed = _allowed_units(user)
            req = (requested_unit or "").strip()
            if req and req != "all":
                return req if req in allowed else "__none__"
            if not allowed:
                return "__none__"
            return allowed[0] if len(allowed) == 1 else {"$in": allowed}
        if requested_unit and requested_unit != "all":
            return requested_unit.strip()
        return None

    async def _enrich_assessments(docs: list[dict]) -> list[dict]:
        if not docs:
            return []
        emp_ids = list({d.get("employee_id") for d in docs if d.get("employee_id")})
        emps = await db.employees.find(
            {"id": {"$in": emp_ids}},
            {"_id": 0, "id": 1, "nip": 1, "nama": 1, "jabatan": 1, "unit": 1, "status_aktif": 1},
        ).to_list(len(emp_ids) + 10)
        emp_map = {e["id"]: e for e in emps}

        ass_ids = [d["id"] for d in docs]
        task_counts_cursor = db.abk_tasks.aggregate([
            {"$match": {"abk_assessment_id": {"$in": ass_ids}}},
            {"$group": {"_id": "$abk_assessment_id", "count": {"$sum": 1}}},
        ])
        task_count_map = {}
        async for row in task_counts_cursor:
            task_count_map[row["_id"]] = row["count"]

        result = []
        for d in docs:
            emp = emp_map.get(d.get("employee_id")) or {}
            item = dict(d)
            item["employee_name"] = emp.get("nama") or "(Pegawai tidak ditemukan)"
            item["employee_nip"] = emp.get("nip") or "-"
            item["employee_jabatan"] = emp.get("jabatan") or "-"
            item["employee_unit"] = emp.get("unit") or d.get("unit") or "-"
            item["task_count"] = task_count_map.get(d["id"], 0)
            result.append(item)
        return result

    async def _query_assessments(
        user,
        period: Optional[str] = None,
        status_label: Optional[str] = None,
        unit: Optional[str] = None,
        search: Optional[str] = None,
    ) -> list[dict]:
        q: dict = {}
        unit_filter = _effective_unit_filter(user, unit)
        if unit_filter:
            q["unit"] = unit_filter
        if period and period != "all":
            q["period"] = period.strip()
        if status_label and status_label != "all":
            q["status_label"] = status_label.strip()

        docs = await db.abk_assessments.find(q, {"_id": 0}).sort("updated_at", -1).to_list(2000)
        enriched = await _enrich_assessments(docs)

        if search and search.strip():
            s = search.strip().lower()
            enriched = [
                item for item in enriched
                if s in (item.get("employee_name") or "").lower()
                or s in (item.get("employee_nip") or "").lower()
                or s in (item.get("employee_jabatan") or "").lower()
                or s in (item.get("employee_unit") or "").lower()
                or s in (item.get("period") or "").lower()
            ]
        return enriched

    @router.get("/employees")
    async def list_abk_employees(
        unit: Optional[str] = Query(None),
        user=Depends(require_abk_access),
    ):
        q: dict = {
            "$or": [
                {"status_aktif": "aktif"},
                {"status_aktif": {"$exists": False}},
                {"status_aktif": ""},
            ]
        }
        unit_filter = _effective_unit_filter(user, unit)
        if unit_filter:
            q["unit"] = unit_filter
        docs = await db.employees.find(
            q,
            {"_id": 0, "id": 1, "nip": 1, "nama": 1, "jabatan": 1, "unit": 1},
        ).sort("nama", 1).to_list(2000)
        return docs

    @router.get("/units")
    async def list_abk_units(user=Depends(require_abk_access)):
        if user.abk_scope == "unit":
            allowed = _allowed_units(user)
            if not allowed:
                return []
            docs = await db.units.find({"nama": {"$in": allowed}}, {"_id": 0}).sort("nama", 1).to_list(500)
            by_name = {d.get("nama"): d for d in docs if d.get("nama")}
            return [
                by_name.get(u) or {"id": "", "nama": u, "code": u.upper().replace(" ", "_")}
                for u in allowed
            ]
        docs = await db.units.find({}, {"_id": 0}).sort("nama", 1).to_list(500)
        known = {d.get("nama") for d in docs if d.get("nama")}
        emp_units = await db.employees.distinct("unit")
        for u in sorted([x for x in emp_units if x and x not in known]):
            docs.append({"id": "", "nama": u, "code": u.upper().replace(" ", "_")})
        return docs

    @router.get("/templates")
    async def list_abk_templates(user=Depends(require_abk_access)):
        templates = await db.abk_templates.find({"is_active": {"$ne": False}}, {"_id": 0}).sort("name", 1).to_list(100)
        if not templates:
            return []
        tpl_ids = [t["id"] for t in templates]
        tasks = await db.abk_template_tasks.find(
            {"abk_template_id": {"$in": tpl_ids}},
            {"_id": 0},
        ).sort("sort_order", 1).to_list(2000)
        task_map: dict[str, list] = {}
        for tk in tasks:
            task_map.setdefault(tk["abk_template_id"], []).append(tk)
        for t in templates:
            t["tasks"] = task_map.get(t["id"], [])
        return templates

    @router.get("/assessments")
    async def list_abk_assessments(
        period: Optional[str] = Query(None),
        status_label: Optional[str] = Query(None),
        unit: Optional[str] = Query(None),
        search: Optional[str] = Query(None),
        user=Depends(require_abk_access),
    ):
        items = await _query_assessments(user, period=period, status_label=status_label, unit=unit, search=search)

        # Distinct periods within user's scope for filter dropdown
        if user.abk_scope == "unit":
            allowed = _allowed_units(user)
            scope_q = {"unit": {"$in": allowed or ["__none__"]}}
        else:
            scope_q = {}
        periods = sorted([p for p in await db.abk_assessments.distinct("period", scope_q) if p], reverse=True)

        total = len(items)
        ideal = sum(1 for i in items if i.get("status_label") == "Ideal")
        berlebih = sum(1 for i in items if i.get("status_label") == "Berlebih")
        kurang = sum(1 for i in items if i.get("status_label") == "Kurang")
        avg_fte = round(sum(float(i.get("fte_score") or 0) for i in items) / total, 2) if total > 0 else 0.0

        return {
            "items": items,
            "periods": periods,
            "summary": {
                "total": total,
                "ideal": ideal,
                "berlebih": berlebih,
                "kurang": kurang,
                "avg_fte": avg_fte,
            },
        }

    @router.get("/assessments/{assessment_id}")
    async def get_abk_assessment(assessment_id: str, user=Depends(require_abk_access)):
        doc = await db.abk_assessments.find_one({"id": assessment_id}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Data ABK tidak ditemukan")
        if user.abk_scope == "unit" and (doc.get("unit") or "").strip() not in _allowed_units(user):
            raise HTTPException(status_code=403, detail="Anda hanya dapat mengakses data ABK unit yang diizinkan")
        enriched = (await _enrich_assessments([doc]))[0]
        tasks = await db.abk_tasks.find(
            {"abk_assessment_id": assessment_id},
            {"_id": 0},
        ).sort("sort_order", 1).to_list(500)
        enriched["tasks"] = tasks
        return enriched

    @router.post("/assessments")
    async def create_abk_assessment(body: AbkAssessmentCreate, user=Depends(require_abk_access)):
        period = (body.period or "").strip()
        if not period:
            raise HTTPException(status_code=400, detail="Periode wajib diisi")
        if not body.tasks:
            raise HTTPException(status_code=400, detail="Minimal harus ada 1 uraian tugas")

        emp = await db.employees.find_one({"id": body.employee_id}, {"_id": 0})
        if not emp:
            raise HTTPException(status_code=404, detail="Pegawai tidak ditemukan")

        emp_unit = (emp.get("unit") or "").strip()
        if user.abk_scope == "unit" and emp_unit not in _allowed_units(user):
            raise HTTPException(status_code=403, detail="Anda hanya dapat membuat ABK untuk pegawai pada unit yang diizinkan")

        unit_doc = await db.units.find_one({"nama": emp_unit}, {"_id": 0, "id": 1}) if emp_unit else None
        unit_id = (unit_doc or {}).get("id") or ""

        metrics = calculate_abk_metrics(body.tasks, body.effective_hours_per_year)
        now = datetime.now(timezone.utc).isoformat()
        assessment_id = str(uuid.uuid4())

        assessment_doc = {
            "id": assessment_id,
            "employee_id": emp["id"],
            "unit_id": unit_id,
            "unit": emp_unit,
            "period": period,
            "effective_hours_per_year": float(body.effective_hours_per_year),
            "total_workload_minutes": metrics["total_workload_minutes"],
            "total_workload_hours": metrics["total_workload_hours"],
            "fte_score": metrics["fte_score"],
            "status_label": metrics["status_label"],
            "notes": (body.notes or "").strip(),
            "created_by": user.user_id,
            "updated_by": user.user_id,
            "created_at": now,
            "updated_at": now,
        }
        await db.abk_assessments.insert_one(assessment_doc)

        task_docs = []
        for t in metrics["tasks"]:
            task_docs.append({
                "id": str(uuid.uuid4()),
                "abk_assessment_id": assessment_id,
                **t,
            })
        if task_docs:
            await db.abk_tasks.insert_many(task_docs)

        return await get_abk_assessment(assessment_id, user)

    @router.put("/assessments/{assessment_id}")
    async def update_abk_assessment(assessment_id: str, body: AbkAssessmentUpdate, user=Depends(require_abk_access)):
        existing = await db.abk_assessments.find_one({"id": assessment_id}, {"_id": 0})
        if not existing:
            raise HTTPException(status_code=404, detail="Data ABK tidak ditemukan")
        if user.abk_scope == "unit" and (existing.get("unit") or "").strip() not in _allowed_units(user):
            raise HTTPException(status_code=403, detail="Anda hanya dapat mengubah data ABK unit yang diizinkan")

        period = (body.period or "").strip()
        if not period:
            raise HTTPException(status_code=400, detail="Periode wajib diisi")
        if not body.tasks:
            raise HTTPException(status_code=400, detail="Minimal harus ada 1 uraian tugas")

        emp = await db.employees.find_one({"id": body.employee_id}, {"_id": 0})
        if not emp:
            raise HTTPException(status_code=404, detail="Pegawai tidak ditemukan")

        emp_unit = (emp.get("unit") or "").strip()
        if user.abk_scope == "unit" and emp_unit not in _allowed_units(user):
            raise HTTPException(status_code=403, detail="Anda hanya dapat mengelola ABK pegawai pada unit yang diizinkan")

        unit_doc = await db.units.find_one({"nama": emp_unit}, {"_id": 0, "id": 1}) if emp_unit else None
        unit_id = (unit_doc or {}).get("id") or ""

        metrics = calculate_abk_metrics(body.tasks, body.effective_hours_per_year)
        now = datetime.now(timezone.utc).isoformat()

        await db.abk_assessments.update_one(
            {"id": assessment_id},
            {"$set": {
                "employee_id": emp["id"],
                "unit_id": unit_id,
                "unit": emp_unit,
                "period": period,
                "effective_hours_per_year": float(body.effective_hours_per_year),
                "total_workload_minutes": metrics["total_workload_minutes"],
                "total_workload_hours": metrics["total_workload_hours"],
                "fte_score": metrics["fte_score"],
                "status_label": metrics["status_label"],
                "notes": (body.notes or "").strip(),
                "updated_by": user.user_id,
                "updated_at": now,
            }},
        )

        # Cascade replace tasks
        await db.abk_tasks.delete_many({"abk_assessment_id": assessment_id})
        task_docs = [
            {"id": str(uuid.uuid4()), "abk_assessment_id": assessment_id, **t}
            for t in metrics["tasks"]
        ]
        if task_docs:
            await db.abk_tasks.insert_many(task_docs)

        return await get_abk_assessment(assessment_id, user)

    @router.post("/assessments/{assessment_id}/duplicate")
    async def duplicate_abk_assessment(
        assessment_id: str,
        body: Optional[AbkDuplicateRequest] = None,
        user=Depends(require_abk_access),
    ):
        existing = await db.abk_assessments.find_one({"id": assessment_id}, {"_id": 0})
        if not existing:
            raise HTTPException(status_code=404, detail="Data ABK tidak ditemukan")
        if user.abk_scope == "unit" and (existing.get("unit") or "").strip() not in _allowed_units(user):
            raise HTTPException(status_code=403, detail="Anda hanya dapat menduplikasi data ABK unit yang diizinkan")

        target_emp_id = (body.employee_id if body and body.employee_id else existing["employee_id"])
        emp = await db.employees.find_one({"id": target_emp_id}, {"_id": 0})
        if not emp:
            raise HTTPException(status_code=404, detail="Pegawai tujuan tidak ditemukan")

        emp_unit = (emp.get("unit") or "").strip()
        if user.abk_scope == "unit" and emp_unit not in _allowed_units(user):
            raise HTTPException(status_code=403, detail="Anda hanya dapat menduplikasi ABK ke pegawai pada unit yang diizinkan")

        unit_doc = await db.units.find_one({"nama": emp_unit}, {"_id": 0, "id": 1}) if emp_unit else None
        unit_id = (unit_doc or {}).get("id") or ""

        new_period = (body.period.strip() if body and body.period else f"{existing.get('period', '')} (Salinan)")
        now = datetime.now(timezone.utc).isoformat()
        new_id = str(uuid.uuid4())

        new_doc = {
            **existing,
            "id": new_id,
            "employee_id": emp["id"],
            "unit_id": unit_id,
            "unit": emp_unit,
            "period": new_period,
            "created_by": user.user_id,
            "updated_by": user.user_id,
            "created_at": now,
            "updated_at": now,
        }
        new_doc.pop("_id", None)
        await db.abk_assessments.insert_one(new_doc)

        old_tasks = await db.abk_tasks.find({"abk_assessment_id": assessment_id}, {"_id": 0}).sort("sort_order", 1).to_list(500)
        if old_tasks:
            new_tasks = [
                {**tk, "id": str(uuid.uuid4()), "abk_assessment_id": new_id}
                for tk in old_tasks
            ]
            await db.abk_tasks.insert_many(new_tasks)

        return await get_abk_assessment(new_id, user)

    @router.delete("/assessments/{assessment_id}")
    async def delete_abk_assessment(assessment_id: str, user=Depends(require_abk_access)):
        existing = await db.abk_assessments.find_one({"id": assessment_id}, {"_id": 0})
        if not existing:
            raise HTTPException(status_code=404, detail="Data ABK tidak ditemukan")
        if user.abk_scope == "unit" and (existing.get("unit") or "").strip() not in _allowed_units(user):
            raise HTTPException(status_code=403, detail="Anda hanya dapat menghapus data ABK unit yang diizinkan")

        await db.abk_tasks.delete_many({"abk_assessment_id": assessment_id})
        await db.abk_assessments.delete_one({"id": assessment_id})
        return {"ok": True}

    @router.get("/export/excel")
    async def export_abk_excel(
        period: Optional[str] = Query(None),
        status_label: Optional[str] = Query(None),
        unit: Optional[str] = Query(None),
        search: Optional[str] = Query(None),
        user=Depends(require_abk_access),
    ):
        items = await _query_assessments(user, period=period, status_label=status_label, unit=unit, search=search)

        wb = Workbook()
        ws = wb.active
        ws.title = "Rekap ABK"

        header_fill = PatternFill(start_color="047857", end_color="047857", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF")

        headers = [
            "No", "NIP", "Nama Pegawai", "Jabatan", "Unit Kerja", "Periode",
            "Jam Efektif/Tahun", "Total Menit/Tahun", "Total Jam/Tahun", "Skor FTE", "Status Beban Kerja", "Catatan",
        ]
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center")

        for idx, item in enumerate(items, start=1):
            ws.append([
                idx,
                item.get("employee_nip", "-"),
                item.get("employee_name", "-"),
                item.get("employee_jabatan", "-"),
                item.get("employee_unit", "-"),
                item.get("period", "-"),
                item.get("effective_hours_per_year", 1250),
                item.get("total_workload_minutes", 0),
                item.get("total_workload_hours", 0),
                item.get("fte_score", 0),
                item.get("status_label", "-"),
                item.get("notes", ""),
            ])

        for col in ws.columns:
            max_len = max((len(str(c.value or "")) for c in col), default=10)
            ws.column_dimensions[col[0].column_letter].width = min(max_len + 4, 42)

        # Sheet 2: Detail Uraian Tugas
        ws2 = wb.create_sheet(title="Detail Uraian Tugas")
        headers2 = [
            "Nama Pegawai", "Unit Kerja", "Periode", "No Tugas",
            "Uraian Tugas", "Satuan Hasil", "Norma Waktu (Menit)", "Volume/Tahun", "Total Menit/Tahun",
        ]
        ws2.append(headers2)
        for col_idx in range(1, len(headers2) + 1):
            cell = ws2.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font

        ass_ids = [i["id"] for i in items]
        tasks_all = await db.abk_tasks.find(
            {"abk_assessment_id": {"$in": ass_ids}},
            {"_id": 0},
        ).sort("sort_order", 1).to_list(10000) if ass_ids else []
        tasks_by_ass: dict[str, list] = {}
        for tk in tasks_all:
            tasks_by_ass.setdefault(tk["abk_assessment_id"], []).append(tk)

        for item in items:
            for idx, tk in enumerate(tasks_by_ass.get(item["id"], []), start=1):
                ws2.append([
                    item.get("employee_name", "-"),
                    item.get("employee_unit", "-"),
                    item.get("period", "-"),
                    idx,
                    tk.get("task_name", ""),
                    tk.get("output_unit", ""),
                    tk.get("norm_time_minutes", 0),
                    tk.get("annual_volume", 0),
                    tk.get("total_minutes", 0),
                ])

        for col in ws2.columns:
            max_len = max((len(str(c.value or "")) for c in col), default=10)
            ws2.column_dimensions[col[0].column_letter].width = min(max_len + 4, 48)

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": 'attachment; filename="Laporan_ABK_HRMS.xlsx"'},
        )

    @router.get("/export/csv")
    async def export_abk_csv(
        period: Optional[str] = Query(None),
        status_label: Optional[str] = Query(None),
        unit: Optional[str] = Query(None),
        search: Optional[str] = Query(None),
        user=Depends(require_abk_access),
    ):
        items = await _query_assessments(user, period=period, status_label=status_label, unit=unit, search=search)
        out = io.StringIO()
        out.write("\ufeff")  # UTF-8 BOM for Excel
        writer = csv.writer(out)
        writer.writerow([
            "No", "NIP", "Nama Pegawai", "Jabatan", "Unit Kerja", "Periode",
            "Jam Efektif/Tahun", "Total Menit/Tahun", "Total Jam/Tahun", "Skor FTE", "Status Beban Kerja", "Catatan",
        ])
        for idx, item in enumerate(items, start=1):
            writer.writerow([
                idx,
                item.get("employee_nip", "-"),
                item.get("employee_name", "-"),
                item.get("employee_jabatan", "-"),
                item.get("employee_unit", "-"),
                item.get("period", "-"),
                item.get("effective_hours_per_year", 1250),
                item.get("total_workload_minutes", 0),
                item.get("total_workload_hours", 0),
                item.get("fte_score", 0),
                item.get("status_label", "-"),
                item.get("notes", ""),
            ])
        return StreamingResponse(
            iter([out.getvalue()]),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="Laporan_ABK_HRMS.csv"'},
        )

    return router
