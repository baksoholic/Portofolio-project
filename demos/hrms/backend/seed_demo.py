"""Idempotent dummy data seeder for HRMS Educatech Demo.

Run inside container:
    docker exec demo_hrms_backend python seed_demo.py
"""
import asyncio
import os
import uuid
from datetime import date, datetime, timedelta, timezone

from motor.motor_asyncio import AsyncIOMotorClient

MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "hrms_demo_isolated")

DUMMY_EMPLOYEES = [
    ("198501012010011001", "Budi Santoso", "L", "Jakarta", "1985-01-01", "Islam", "Jl. Contoh Melati No. 12", "081234560001", "budi.santoso@demo.educatech.my.id", "Menikah", "Kepala Unit", "Manajemen", "Tetap", "2010-01-15"),
    ("198703152011012002", "Siti Rahmawati", "P", "Bandung", "1987-03-15", "Islam", "Jl. Contoh Anggrek No. 7", "081234560002", "siti.r@demo.educatech.my.id", "Menikah", "Wakil Kepala Unit", "Kurikulum", "Tetap", "2011-08-01"),
    ("199005202013021003", "Ahmad Fauzi", "L", "Surabaya", "1990-05-20", "Islam", "Jl. Contoh Kenanga No. 3", "081234560003", "ahmad.f@demo.educatech.my.id", "Belum Menikah", "Guru Matematika", "SMP Nusantara 01", "Kontrak", "2013-07-10"),
    ("198809102012032004", "Dewi Lestari", "P", "Yogyakarta", "1988-09-10", "Kristen", "Jl. Contoh Mawar No. 21", "081234560004", "dewi.l@demo.educatech.my.id", "Menikah", "Guru Bahasa Indonesia", "SD Nusantara 01", "Tetap", "2012-09-01"),
    ("199112052014021005", "Rizky Pratama", "L", "Medan", "1991-12-05", "Islam", "Jl. Contoh Dahlia No. 5", "081234560005", "rizky.p@demo.educatech.my.id", "Menikah", "Guru Sains", "SMP Nusantara 01", "Kontrak", "2014-02-20"),
    ("198606182009012006", "Ratna Sari", "P", "Semarang", "1986-06-18", "Islam", "Jl. Contoh Cempaka No. 9", "081234560006", "ratna.s@demo.educatech.my.id", "Menikah", "Guru Kelas", "SD Nusantara 01", "Tetap", "2009-06-01"),
    ("199408222015031007", "Doni Kurniawan", "L", "Malang", "1994-08-22", "Katolik", "Jl. Contoh Flamboyan No. 14", "081234560007", "doni.k@demo.educatech.my.id", "Belum Menikah", "Guru Bahasa Inggris", "SMA Nusantara 01", "Honorer", "2015-11-05"),
    ("198711132011022008", "Ani Wijayanti", "P", "Solo", "1987-11-13", "Islam", "Jl. Contoh Melati No. 8", "081234560008", "ani.w@demo.educatech.my.id", "Menikah", "Guru IPS", "SMP Nusantara 01", "Tetap", "2011-04-12"),
    ("199210302016011009", "Fajar Nugroho", "L", "Denpasar", "1992-10-30", "Hindu", "Jl. Contoh Kamboja No. 2", "081234560009", "fajar.n@demo.educatech.my.id", "Menikah", "Staf Tata Usaha", "Tata Usaha", "Tetap", "2016-03-01"),
    ("199501152017022010", "Maya Anggraini", "P", "Palembang", "1995-01-15", "Islam", "Jl. Contoh Teratai No. 11", "081234560010", "maya.a@demo.educatech.my.id", "Belum Menikah", "Pustakawan", "Perpustakaan", "Honorer", "2017-08-15"),
]


async def main():
    client = AsyncIOMotorClient(MONGO_URL)
    db = client[DB_NAME]
    now_iso = datetime.now(timezone.utc).isoformat()
    today = date.today()

    # 1. Force neutral Educatech Demo branding in settings
    await db.settings.update_one(
        {"_id": "app"},
        {
            "$set": {
                "institution_name": "HRMS Educatech Demo",
                "institution_subtitle": "Manajemen SDM & Payroll",
                "login_headline": "Kelola data pegawai institusi Anda dengan presisi.",
                "login_description": "Lingkungan sandbox demo HRMS dengan data fiktif Bahasa Indonesia.",
                "brand_color": "#4F46E5",
                "logo_path": "",
            }
        },
        upsert=True,
    )

    # 2. Seed employees if empty
    emp_count = await db.employees.count_documents({})
    created_emps = 0
    if emp_count == 0:
        for nip, nama, gender, tl, tgl, agama, alamat, hp, email, nikah, jab, unit, status, tgl_masuk in DUMMY_EMPLOYEES:
            eid = str(uuid.uuid4())
            await db.employees.insert_one({
                "id": eid,
                "nip": nip,
                "nama": nama,
                "gender": gender,
                "tempat_lahir": tl,
                "tanggal_lahir": tgl,
                "agama": agama,
                "alamat": alamat,
                "no_hp": hp,
                "email": email,
                "status_pernikahan": nikah,
                "jabatan": jab,
                "unit": unit,
                "status_kepegawaian": status,
                "status_aktif": "aktif",
                "tanggal_masuk": tgl_masuk,
                "foto_url": "",
                "atasan_langsung": "",
                "keluarga": [{"hubungan": "Istri" if gender == "L" else "Suami", "nama": f"Pasangan {nama.split()[0]}", "pekerjaan": "Wiraswasta"}] if nikah == "Menikah" else [],
                "pendidikan": [{"jenjang": "S1", "nama_institusi": "Universitas Negeri Demo", "jurusan": "Pendidikan", "tahun_masuk": "2006", "tahun_lulus": "2010"}],
                "karir": [{"jabatan": jab, "instansi": "Edu Nusantara Demo", "tahun_mulai": tgl_masuk[:4], "tahun_selesai": "Sekarang"}],
                "pelatihan": [{"nama_pelatihan": "Pelatihan Kompetensi Dasar", "penyelenggara": "Educatech Academy Demo", "tahun": "2026", "durasi": "32 jam"}],
                "created_at": now_iso,
            })
            created_emps += 1

    # Link demo accounts to dummy employees
    siti = await db.employees.find_one({"nama": "Siti Rahmawati"})
    dewi = await db.employees.find_one({"nama": "Dewi Lestari"})
    if siti:
        await db.users.update_one({"email": "atasan.demo@hrms.demo"}, {"$set": {"employee_id": siti["id"]}})
        await db.employees.update_many(
            {"nama": {"$in": ["Dewi Lestari", "Doni Kurniawan", "Maya Anggraini"]}},
            {"$set": {"atasan_langsung": siti["id"]}},
        )
    if dewi:
        await db.users.update_one({"email": "pegawai.demo@hrms.demo"}, {"$set": {"employee_id": dewi["id"]}})

    # 3. Seed sample announcements if empty
    created_ann = 0
    if await db.announcements.count_documents({}) == 0:
        samples = [
            ("Selamat Datang di Sandbox HRMS", "Seluruh data kepegawaian, presensi, dan slip gaji pada demo ini adalah data simulasi fiktif.", "info"),
            ("Batas Input Presensi Bulanan", "Rekap kehadiran bulanan ditutup setiap tanggal 25 pukul 17.00 WIB (contoh pengumuman).", "warning"),
            ("Evaluasi Kinerja Semester Ganjil Dibuka", "Seluruh pimpinan unit dapat mulai mengisi penilaian kinerja pegawai pada menu Penilaian.", "success"),
        ]
        for title, msg, level in samples:
            await db.announcements.insert_one({
                "id": str(uuid.uuid4()),
                "title": title,
                "message": msg,
                "level": level,
                "status": "published",
                "effective_status": "published",
                "publish_at": now_iso,
                "send_email": False,
                "email_queued": False,
                "email_recipients_count": 0,
                "expires_at": "",
                "created_at": now_iso,
                "created_by": "seed-demo",
                "author_name": "Admin Demo",
            })
            created_ann += 1

    # 4. Seed sample calendar events if empty
    created_ev = 0
    if await db.calendar_events.count_documents({}) == 0:
        events = [
            ("Rapat Koordinasi Bulanan SDM", (today + timedelta(days=3)).isoformat(), (today + timedelta(days=3)).isoformat(), "jadwal_akademik", "#4F46E5"),
            ("Workshop Digitalisasi Administrasi", (today + timedelta(days=10)).isoformat(), (today + timedelta(days=11)).isoformat(), "jadwal_akademik", "#06B6D4"),
            ("Evaluasi Kinerja Pegawai Q1", (today + timedelta(days=18)).isoformat(), (today + timedelta(days=20)).isoformat(), "ujian_asesmen", "#7C3AED"),
            ("Pembagian Slip Gaji Simulasi", (today + timedelta(days=25)).isoformat(), (today + timedelta(days=25)).isoformat(), "jadwal_akademik", "#6366F1"),
        ]
        for title, sd, ed, cat, color in events:
            await db.calendar_events.insert_one({
                "id": str(uuid.uuid4()),
                "external_uid": "",
                "calendar_id": "manual",
                "calendar_name": "Kalender Demo",
                "title": title,
                "description": "Agenda simulasi untuk demo HRMS Educatech.",
                "start_date": sd,
                "end_date": ed,
                "category": cat,
                "color": color,
                "source": "manual",
                "all_day": True,
                "created_by": "seed-demo",
                "created_at": now_iso,
            })
            created_ev += 1

    print(
        f"[HRMS Demo Seed] DB={DB_NAME} | employees+={created_emps} | announcements+={created_ann} | events+={created_ev} | branding=HRMS Educatech Demo"
    )
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
