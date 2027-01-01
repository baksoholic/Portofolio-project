# Educatech (`educatech.my.id`) — Portofolio Produk & Layanan Software

Aplikasi web **Portofolio Produk & Layanan Software Pribadi** untuk domain **`educatech.my.id`**, dibangun dengan **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma**, **Motion**, **Anime.js**, **Recharts**, **shadcn/ui (Radix)**, **Zod**, dan **React Hook Form**.

Dilengkapi:
- **Storefront modern dark-first** (Electric Indigo → Violet & Crisp Cyan, tanpa warna lembaga) dengan toggle Light/Dark dan pencarian cepat `Ctrl+K`.
- **Panel Admin CMS (`/admin`)** terlindungi HTTP-only JWT cookie + bcrypt password hash.
- **Bundling 7 Live Demo Sandbox (`/demo/<slug>`)** dengan data dummy Bahasa Indonesia yang sepenuhnya terisolasi dari source code produksi asli.
- **Keranjang & Checkout dinamis** dengan validasi server-side (total selalu dihitung ulang dari database).
- **Integrasi Pembayaran modular** (`PAYMENT_MODE=mock` sandbox & adapter **Midtrans Snap** + webhook SHA-512 idempotent).
- **Notifikasi Email otomatis** (`Resend` → fallback `Nodemailer SMTP` → fallback console preview, seluruhnya tercatat di `EmailLog`).
- **Docker Compose + Caddy Reverse Proxy** siap pakai untuk HTTPS otomatis `educatech.my.id` beserta template alternatif subdomain.

---

## 1. Hasil Audit Folder Proyek Asli (Keamanan & Isolasi)

Seluruh folder proyek asli di root direktori **TIDAK dimodifikasi**, **TIDAK di-copy `.env`/data produksinya**, dan diabaikan di `.gitignore`, `.dockerignore`, `tsconfig.json`, serta `eslint.config.mjs`.

| # | Slug Demo | Folder Asli | Stack Utama | Port Dev / Docker | Kebutuhan DB & Env | Status & Catatan Demo |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `hrms` | `guru-manager-pro` | FastAPI + React 19 (Vite, Tailwind v3) | Frontend `:3000` / `:80`, Backend `:8000` | MongoDB 7, `MONGO_URL`, `ADMIN_*`, `DMS_*`, `LMS_*` | Source lengkap. Tersedia sandbox interaktif di `/demo/hrms` + overlay Docker terisolasi (`demo_hrms_mongo_data`). |
| 2 | `connect` | `demos/connect` *(salinan bersih dari `THI-Connect`)* | Next.js 14 + Prisma + NextAuth + Tailwind v3 | `:3000` | SQLite / PostgreSQL, `NEXTAUTH_SECRET`, `GDRIVE_*`, `SMTP_*` | Salinan white-label bebas identitas lembaga. Redirect otomatis dari `/demo/thi-connect` → `/demo/connect`. |
| 3 | `lms` | `lms-thi-pro` | FastAPI + React 19 (Vite, Tailwind v4, TypeScript) | Frontend `:3000` / `:8080`, Backend `:8001` | MongoDB 4.4+, `HRMS_JWT_SECRET`, `SUPERADMIN_*` | Source lengkap. Tersedia `backend/seed.py`. Sandbox interaktif di `/demo/lms`. |
| 4 | `catering` | `Catering-app` | FastAPI + React 19 (CRACO, Tailwind v3) | Frontend `:3000` / `:8080`, Backend `:8000` | MongoDB 7, `JWT_SECRET`, `ADMIN_*`, `GDRIVE_*` | Source lengkap. Aset menu di `frontend/public/img/`. Tersedia `backend/seed.py`. Sandbox di `/demo/catering`. |
| 5 | `mini-erp` | `thi-mini-erp` | FastAPI + React 19 (Vite, Tailwind v4, TypeScript) | Frontend `:3000` / `:3090`, Backend `:8001` | MongoDB 7, `MONGO_URL`, `DB_NAME` | Source lengkap. Tersedia `backend/seed.py`. Sandbox POS & Jurnal di `/demo/mini-erp`. |
| 6 | `approval` | `approve-it` | Laravel 12 (PHP 8.2+) + Inertia.js + React 18 | Web `:8000` / `:80` | MySQL 8, Redis 7, Reverb, `GOOGLE_DRIVE_*`, `RESEND_*` | Source lengkap (`DatabaseSeeder.php`). **Penting:** Compose produksi asli memakai volume eksternal `approveit_db_permanent` — *TIDAK* dipakai pada overlay demo (`docker-compose.subdomains.yml` memakai volume demo baru). |
| 7 | `quran-learning` | `btq-ummi-app` | *(Repo Git kosong — 0 commit lokal)* | — | — | **Temuan audit:** Remote menunjuk `btq-ummi-app.git` tanpa file source lokal. Dibuatkan **adapter demo fallback lengkap** di `/demo/quran-learning` (Halaqah, Mutaba'ah, Penilaian Makhraj/Tajwid). |

> **Catatan tambahan:** Folder `thi-workspace-landingpage` adalah portal statis lama milik lembaga dan sengaja tidak dimasukkan ke dalam bundling brand pribadi `educatech.my.id`.

---

## 2. Arsitektur Bundling & Keamanan Demo

- **Default Path-Based (Mudah SSL & Hemat Resource):**
  - `https://educatech.my.id` → Web Portofolio + Checkout + API
  - `https://educatech.my.id/admin` → Panel Backend CMS
  - `https://educatech.my.id/demo/<slug>` → 7 Demo Sandbox Interaktif terisolasi
- **Demo Switcher Bar / Floating Dock:** Tersedia di bagian bawah setiap demo (collapsible), memungkinkan calon pembeli berpindah antar 7 proyek dalam 1 klik, ganti tema gelap/terang, kembali ke beranda, menekan **Pesan / Kustomisasi**, atau menekan **Reset Data Demo**.
- **Auto-Reset Demo:** Setiap sandbox menyimpan perubahan sementara di `localStorage` browser pengunjung saja (tidak mengubah data pengunjung lain) dan otomatis kedaluwarsa setelah 60 menit atau langsung direset saat tombol **Reset Data Demo** ditekan.
- **Database Portofolio:** Default lokal memakai SQLite (`prisma/schema.prisma`), sedangkan Docker produksi otomatis memakai PostgreSQL 16 (`prisma/schema.postgresql.prisma`).

---

## 3. Menjalankan Secara Lokal (Development)

```powershell
# 1. Salin environment template
Copy-Item .env.example .env

# 2. Install dependensi
npm install

# 3. Generate Prisma client, buat tabel, dan isi seed awal (7 produk + paket placeholder Rp 0 + FAQ + admin)
npm run db:setup

# 4. Jalankan audit ringkas folder demo (opsional)
npx tsx scripts/seed-all-demos.ts

# 5. Jalankan server dev
npm run dev
```

Buka:
- Storefront: `http://localhost:3000`
- Admin CMS: `http://localhost:3000/admin`
- Live Demo: `http://localhost:3000/demo/hrms` (atau slug lainnya)

### Menjalankan Seluruh 6 Aplikasi Demo Asli (*White-Label*) di Lokal Windows
Seluruh dependensi (`demos/.venv`, `node_modules`, PHP 8.4 + `vendor`, serta database dummy terisolasi) disiapkan di dalam folder `demos/`.

```powershell
# Jalankan portofolio + 6 aplikasi demo asli sekaligus (11 service)
node scripts/dev-supervisor.js

# Atau lewat PowerShell background (hanya di terminal pribadi):
powershell -ExecutionPolicy Bypass -File .\scripts\start-all-demos.ps1
# Hentikan dengan:
powershell -ExecutionPolicy Bypass -File .\scripts\stop-all-demos.ps1
```

| Demo | URL Lokal | Backend API | Akun Demo Lokal |
| :--- | :--- | :--- | :--- |
| **HRMS** | `http://localhost:3101` | `:8101` (`hrms_demo_isolated`) | `admin.demo@educatech.my.id` / `DemoUser#2027` |
| **Connect Suite** | `http://localhost:3102` | Built-in (`demo_isolated.db`) | `admin.demo@educatech.my.id` / `DemoUser#2027` |
| **LMS Platform** | `http://localhost:3103` | `:8103` (`lms_demo_isolated`) | `admin.lms@educatech.my.id` / `DemoUser#2027` |
| **Catering App** | `http://localhost:3104` | `:8104` (`catering_demo_isolated`) | `admin.catering@educatech.my.id` / `DemoUser#2027` |
| **Mini-ERP** | `http://localhost:3105` | `:8105` (`erp_demo_isolated`) | `admin.demo@educatech.my.id` / `DemoUser#2027` |
| **Approval Workflow** | `http://localhost:3106` | Built-in Laravel (`database.sqlite`) | `admin.approval@educatech.my.id` / `DemoUser#2027` |
| **Qur'an Learning** | `http://localhost:3000/demo/quran-learning` | Sandbox bawaan | Langsung coba tanpa login |

---

## 4. Login Pertama ke Panel `/admin` & Mengatur Harga

1. Sebelum menjalankan `npm run db:setup` (atau `docker compose up`), ubah nilai berikut di file `.env`:
   - `ADMIN_EMAIL` (default template: `admin@educatech.my.id`)
   - `ADMIN_PASSWORD` (ganti dengan kata sandi kuat!)
   - `AUTH_SECRET` (generate minimal 32 karakter acak: `openssl rand -hex 32`)
2. Buka `/admin/login` dan masuk dengan `ADMIN_EMAIL` + `ADMIN_PASSWORD`.
3. Masuk ke menu **Harga & Paket (`/admin/pricing`)** — seluruh paket awal di-seed dengan `Rp 0` dan toggle **Tampilkan Harga = Nonaktif** (tampil sebagai *"Hubungi untuk Harga"*). Masukkan harga integer IDR dan aktifkan sakelar agar harga tampil publik & bisa dibayar.
4. Masuk ke menu **FAQ & Pengaturan (`/admin/settings`)** untuk menyesuaikan nama brand, nomor WhatsApp, email kontak, sosial media, serta mode pembayaran.

---

## 5. Deployment Produksi (`educatech.my.id`) dengan Docker Compose

### A. Setup DNS Domain `educatech.my.id`
Arahkan DNS record di panel registrar / Cloudflare Anda ke IP publik VPS Ubuntu:
- `A` record `@` (`educatech.my.id`) → `<IP_VPS>`
- `A` record `www` (`www.educatech.my.id`) → `<IP_VPS>`
- *(Opsional untuk mode subdomain)* `A` record `*` atau masing-masing subdomain: `hrms`, `connect`, `lms`, `catering`, `erp`, `approval`, `quran` → `<IP_VPS>`

### B. Jalankan Satu Perintah (Mode Path-Based — Rekomendasi)
```bash
cp .env.example .env
nano .env   # Isi POSTGRES_PASSWORD, AUTH_SECRET, ADMIN_PASSWORD, NEXT_PUBLIC_APP_URL=https://educatech.my.id
docker compose up -d --build
```
Caddy otomatis menerbitkan dan memperpanjang sertifikat SSL HTTPS Let's Encrypt untuk `educatech.my.id` dan `www.educatech.my.id`.

### C. Opsi Alternatif: Subdomain Penuh + Stack Upstream Terisolasi
Jika VPS memiliki RAM memadai (≥ 8 GB) dan Anda ingin menjalankan stack container asli secara paralel:
- `docker-compose.subdomains.yml` membangun ke-6 container demo dari salinan *white-label* di folder **`demos/`** (bukan langsung dari folder produksi asli), sehingga nama/domain/email/logo lembaga sudah dibersihkan total dan volume produksi asli tetap aman.
- Gunakan template `Caddyfile.subdomains.example` (atau `nginx.conf.subdomain.example` bila memakai Nginx + Certbot).
- Jalankan overlay terisolasi:
  ```bash
  docker compose -f docker-compose.yml -f docker-compose.subdomains.yml --profile live-stacks up -d --build
  ```
- Ubah kolom `demoUrl` masing-masing produk di `/admin/products` ke subdomain (mis. `https://hrms.educatech.my.id`).

---

## 6. Beralih dari Mode `mock` ke Produksi (Midtrans & Email)

### A. Integrasi Pembayaran (Midtrans Snap)
1. Daftar akun di [Midtrans Dashboard](https://dashboard.midtrans.com/) dan ambil `Server Key` & `Client Key`.
2. Di `.env`, set:
   ```env
   PAYMENT_MODE="production"
   MIDTRANS_SERVER_KEY="Mid-server-xxxx"
   MIDTRANS_CLIENT_KEY="Mid-client-xxxx"
   NEXT_PUBLIC_MIDTRANS_CLIENT_KEY="Mid-client-xxxx"
   MIDTRANS_IS_PRODUCTION="true" # set "false" jika masih uji coba Midtrans Sandbox
   ```
3. Pada dashboard Midtrans → *Settings* → *Configuration*, set **Payment Notification URL** ke:
   ```
   https://educatech.my.id/api/payments/webhook
   ```
   Webhook sudah memverifikasi `signature_key` SHA-512, nominal pembayaran, dan bersifat **idempotent** (tidak memproses ulang atau mengirim email ganda).
4. Buka `/admin/settings` → ubah **Mode Pembayaran** ke `Production (Midtrans Snap)` lalu simpan.

### B. Email Otomatis (`educatech.my.id`)
Prioritas pengiriman di `src/lib/email.ts`:
1. **Resend (Direkomendasikan):** Verifikasi domain `educatech.my.id` (SPF/DKIM/DMARC), lalu isi `RESEND_API_KEY` dan `EMAIL_FROM="Educatech <no-reply@educatech.my.id>"`.
2. **Nodemailer SMTP (Fallback):** Jika `RESEND_API_KEY` kosong, isi `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, dan `SMTP_PASS`.
3. **Console Preview:** Jika keduanya kosong, HTML email tetap di-log ke terminal dan tercatat sebagai status `PREVIEW` di tabel `EmailLog` (`/admin/settings` → tab **Log Email**).

---

## 7. Script Penting

| Command | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan dev server Next.js |
| `npm run db:setup` | `prisma generate` + `prisma db push` + `seed.ts` |
| `npm run db:seed` | Menjalankan seed idempotent |
| `npm run typecheck` | Pengecekan TypeScript (`tsc --noEmit`) |
| `npm run lint` | Pengecekan ESLint |
| `npm run build` | Generate Prisma Client + Build produksi Next.js |
