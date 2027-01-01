# Panduan Deploy di Server Ubuntu (Docker + Cloudflare Tunnel)

Panduan ini menyiapkan aplikasi **Nusantara Catering Demo Catering** di server Ubuntu (22.04 / 24.04) menggunakan **Docker Compose** dan **Cloudflare Tunnel** tanpa perlu membuka port publik (80/443) di firewall/router.

## Arsitektur

```
Pengunjung / Admin
        │
        ▼ (HTTPS otomatis dari Cloudflare)
Cloudflare Tunnel (container: catering-cloudflared)
        │
        ▼ (http://frontend:80 di internal docker network)
Nginx Frontend (container: catering-frontend)
   ├── /*     → React Static Build (Landing Page & Portal Admin)
   └── /api/* → FastAPI Backend (container: catering-backend:8000)
                        │
                        ▼
                MongoDB 7 (container: catering-mongo, volume: mongo_data)
```

## 1. Clone Repository

```bash
git clone https://github.com/baksoholic/Catering-app.git
cd Catering-app
```

## 2. Siapkan Cloudflare Tunnel

1. Buka [Cloudflare Zero Trust Dashboard](https://one.dash.cloudflare.com/).
2. Masuk ke **Networks → Tunnels → Create a tunnel**.
3. Pilih **Cloudflared**, beri nama misalnya `catering-app`.
4. Di bagian instalasi, salin **Tunnel Token** (string panjang setelah `--token `).
5. Pada tab **Public Hostname**, tambahkan:
   - **Subdomain / Domain**: misalnya `catering.domainanda.com`
   - **Service Type**: `HTTP`
   - **URL**: `frontend:80`
6. Simpan tunnel.

> **Catatan**: Karena container `cloudflared` berjalan di Docker network yang sama (`catering-net`), cukup arahkan URL ke `frontend:80` (bukan `localhost:80`).

## 3. Jalankan Script Setup Ubuntu

```bash
chmod +x deploy/setup-ubuntu.sh
./deploy/setup-ubuntu.sh
```

Script ini akan:
1. Menginstall **Docker Engine** & **Docker Compose plugin** (jika belum terinstall).
2. Membuat file `.env` dari `.env.docker.example` dengan `JWT_SECRET` acak.

## 4. Edit Konfigurasi `.env`

```bash
nano .env
```

Sesuaikan nilai berikut:

```env
DB_NAME=catering_demo_isolated
FRONTEND_PORT=8080
CORS_ORIGINS=https://catering.domainanda.com
JWT_SECRET=<otomatis sudah diisi oleh script>
ADMIN_EMAIL=admin@domainanda.com
ADMIN_PASSWORD=PasswordKuatAnda123!
CLOUDFLARE_TUNNEL_TOKEN=<paste token dari Cloudflare>

# Opsional: Upload Bukti Transaksi (struk/nota) ke Google Drive
GDRIVE_CLIENT_ID=<client id oauth2 google>
GDRIVE_CLIENT_SECRET=<client secret oauth2 google>
GDRIVE_REFRESH_TOKEN=<refresh token oauth2 google>
GDRIVE_FOLDER_ID=<id folder google drive tujuan, opsional>
```

> **Cara singkat mendapatkan Google Drive Refresh Token**:
> 1. Buat OAuth 2.0 Client ID (tipe *Web application*) di Google Cloud Console & aktifkan **Google Drive API**.
> 2. Tambahkan redirect URI `https://developers.google.com/oauthplayground`.
> 3. Buka OAuth 2.0 Playground, aktifkan **Use your own OAuth credentials**, isi Client ID & Secret, lalu pilih scope `https://www.googleapis.com/auth/drive.file`.
> 4. Authorize → Exchange authorization code for tokens → salin `refresh_token`.
> 5. *(Opsional)* Buat folder khusus di Google Drive dan salin ID folder dari URL browser (`https://drive.google.com/drive/folders/<ID_FOLDER>`).

## 5. Build & Jalankan Semua Container

```bash
docker compose --profile tunnel up -d --build
```

Cek status dan log:

```bash
docker compose --profile tunnel ps
docker compose --profile tunnel logs -f backend
docker compose --profile tunnel logs -f cloudflared
```

> Untuk menguji tanpa Cloudflare Tunnel (misalnya akses lokal lewat SSH tunnel), jalankan:
> ```bash
> docker compose up -d --build
> ```
> Lalu akses di `http://127.0.0.1:8080`.

## 6. Update Aplikasi

```bash
git pull origin main
docker compose --profile tunnel up -d --build
```

## 7. Backup & Restore MongoDB

**Backup:**
```bash
docker exec catering-mongo mongodump --db catering_demo_isolated --archive=/tmp/msj_backup.archive --gzip
docker cp catering-mongo:/tmp/msj_backup.archive ./msj_backup_$(date +%Y%m%d).archive
```

**Restore:**
```bash
docker cp ./msj_backup_YYYYMMDD.archive catering-mongo:/tmp/msj_backup.archive
docker exec catering-mongo mongorestore --archive=/tmp/msj_backup.archive --gzip --drop
```
