# Nusantara Catering Demo — Catering App

Aplikasi web profil perusahaan dan portal internal operasional katering untuk **Nusantara Catering Demo (NCD)**.

## Fitur Utama

- **Landing Page Publik**: Profil perusahaan, layanan katering, galeri menu (`/img/hero.jpg`, `/img/kitchen.jpg`, `/img/menu1.jpg`–`/img/menu6.jpg`), daftar klien, tombol WhatsApp, dan form permintaan penawaran.
- **Portal Admin & Staf (`/admin`)** dengan autentikasi JWT lokal & kontrol akses berbasis role (`admin`, `keuangan`, `logistik`, `menunggu`):
  - Dashboard ringkasan omzet, pengeluaran, kas, piutang, dan grafik tren
  - Pengeluaran / belanja harian (terintegrasi otomatis ke buku kas & stok logistik)
  - Pengiriman harian per customer & paket
  - Invoice otomatis (perhitungan PPh & status pembayaran) & cetak
  - Pembayaran customer, Buku Kas, Kartu Piutang, dan Laporan Laba & Rugi
  - Logistik & Stok: Master barang, mutasi masuk/keluar, rekap pemakaian, dan stock opname
  - Master customer, kategori biaya, pesan masuk dari landing page, pengguna & role, pengaturan perusahaan

## Tech Stack

- **Backend**: FastAPI, Motor (async MongoDB), PyJWT, bcrypt
- **Frontend**: React 19, CRACO, Tailwind CSS, Radix UI / shadcn, Recharts
- **Database**: MongoDB 7
- **Deploy Produksi**: Docker Compose + Nginx reverse proxy + Cloudflare Tunnel

## Menjalankan Secara Lokal (Desktop)

### 1. Prasyarat
- Python 3.11+
- Node.js 20+
- MongoDB 7 berjalan di `127.0.0.1:27017` (atau gunakan MongoDB Atlas di `MONGO_URL`)

### 2. Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate   # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env     # Sesuaikan MONGO_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
uvicorn server:app --reload --port 8000
```

### 3. Frontend
```powershell
cd frontend
npm install --legacy-peer-deps
copy .env.example .env     # Default: REACT_APP_BACKEND_URL=http://localhost:8000
npm start
```

Buka `http://localhost:3000`. Akun admin default (jika database masih kosong):
- Email: `admin.catering@educatech.my.id`
- Password: `admin123` (segera ubah di produksi via env `ADMIN_PASSWORD`)

## Deploy Server Ubuntu (Docker + Cloudflare Tunnel)

Lihat panduan lengkap di [deploy/DEPLOY_UBUNTU_DOCKER.md](deploy/DEPLOY_UBUNTU_DOCKER.md).

Ringkasan cepat:
```bash
git clone https://github.com/baksoholic/Catering-app.git
cd Catering-app
chmod +x deploy/setup-ubuntu.sh
./deploy/setup-ubuntu.sh
# Edit .env (CORS_ORIGINS, ADMIN_EMAIL, ADMIN_PASSWORD, CLOUDFLARE_TUNNEL_TOKEN)
docker compose --profile tunnel up -d --build
```
