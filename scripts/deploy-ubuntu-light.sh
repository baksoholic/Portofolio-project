#!/usr/bin/env bash
# ==============================================================================
# scripts/deploy-ubuntu-light.sh
# Deploy hemat RAM untuk Educatech (educatech.my.id) + 6 demo asli (white-label)
# pada server Ubuntu yang sudah menjalankan container produksi lain & WordPress.
#
# Penggunaan:
#   chmod +x scripts/deploy-ubuntu-light.sh
#   ./scripts/deploy-ubuntu-light.sh core      # Portfolio + CMS + Postgres saja (:3080)
#   ./scripts/deploy-ubuntu-light.sh full      # + 6 aplikasi demo asli (:3101-:3106)
# ==============================================================================
set -euo pipefail

MODE="${1:-full}"
COMPOSE="docker compose -f docker-compose.light.yml"

if [[ ! -f ".env" ]]; then
  echo "[!] File .env belum ada. Membuat dari .env.example ..."
  cp .env.example .env
  echo "[!] Edit .env terlebih dahulu (POSTGRES_PASSWORD, ADMIN_PASSWORD, AUTH_SECRET, NEXT_PUBLIC_APP_URL), lalu jalankan ulang."
  exit 1
fi

# Pastikan secret demo tersedia di .env
if ! grep -q '^DEMO_APPROVAL_APP_KEY=' .env; then
  echo "DEMO_APPROVAL_APP_KEY=base64:$(openssl rand -base64 32)" >> .env
  echo "[+] DEMO_APPROVAL_APP_KEY dibuat otomatis di .env"
fi
if ! grep -q '^DEMO_CONNECT_SECRET=' .env; then
  echo "DEMO_CONNECT_SECRET=$(openssl rand -hex 32)" >> .env
  echo "[+] DEMO_CONNECT_SECRET dibuat otomatis di .env"
fi
if ! grep -q '^DEMO_LMS_JWT_SECRET=' .env; then
  echo "DEMO_LMS_JWT_SECRET=$(openssl rand -hex 32)" >> .env
fi
if ! grep -q '^DEMO_CATERING_JWT_SECRET=' .env; then
  echo "DEMO_CATERING_JWT_SECRET=$(openssl rand -hex 32)" >> .env
fi

# Cek bentrok port 3080 (jangan sampai bentrok proses non-educatech)
if ss -tulpn 2>/dev/null | grep -q ':3080 ' && ! docker ps --format '{{.Names}}' | grep -q '^educatech_web$'; then
  echo "[!] Port 3080 sudah dipakai proses lain! Hentikan dulu atau ubah port di docker-compose.light.yml."
  exit 1
fi

echo "=== [1/4] Build & Start Core (educatech_web + postgres di 127.0.0.1:3080) ==="
$COMPOSE build web
$COMPOSE up -d postgres web

if [[ "$MODE" == "full" ]]; then
  echo "=== [2/4] Build 6 Demo Asli SATU PER SATU (hemat RAM) ==="
  $COMPOSE --profile live-stacks build demo-connect-app
  $COMPOSE --profile live-stacks build demo-hrms-backend demo-hrms-frontend
  $COMPOSE --profile live-stacks build demo-lms-backend demo-lms-frontend
  $COMPOSE --profile live-stacks build demo-catering-backend demo-catering-frontend
  $COMPOSE --profile live-stacks build demo-erp-backend demo-erp-frontend
  $COMPOSE --profile live-stacks build demo-approval-app

  echo "=== Menjalankan 6 Demo Asli ==="
  $COMPOSE --profile live-stacks up -d

  echo "=== [3/4] Seed Idempotent Database Demo Terisolasi ==="
  sleep 8

  # LMS sample courses & directory
  docker exec -i demo_lms_backend python - <<'PY'
import asyncio, subprocess, sys
from lib.db import db
async def check():
    return await db.courses.count_documents({})
if asyncio.run(check()) == 0:
    subprocess.run([sys.executable, "seed.py"], check=True)
else:
    print("LMS sudah ter-seed")
PY

  # Mini-ERP sample data + super_admin demo account
  docker exec demo_erp_backend python seed.py
  docker exec -i demo_erp_backend python - <<'PY'
import asyncio, os
from passlib.context import CryptContext
from lib.db import db
async def main():
    ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")
    pw = os.environ.get("DEMO_DEFAULT_PASSWORD", "DemoUser#2027")
    await db.users.update_one(
        {"email": "admin.demo@educatech.my.id"},
        {"$set": {
            "user_id": "user_demo_admin",
            "email": "admin.demo@educatech.my.id",
            "name": "Admin Demo ERP",
            "password_hash": ctx.hash(pw),
            "role": "super_admin",
            "nip": None,
            "picture": None,
        }},
        upsert=True,
    )
    print("ERP admin ready")
asyncio.run(main())
PY

  # HRMS demo branding & sample employees/announcements/events + ABK template seed
  docker exec demo_hrms_backend python seed_demo.py || true
  docker exec demo_hrms_backend python seed_abk.py || true
fi

echo "=== [4/4] Bersihkan build cache agar disk tetap lega ==="
docker builder prune -f

echo ""
echo "=== Verifikasi Endpoint Lokal ==="
sleep 4
for item in \
  "Portfolio:http://127.0.0.1:3080/api/health" \
  "HRMS:http://127.0.0.1:3101/" \
  "Connect:http://127.0.0.1:3102/login" \
  "LMS:http://127.0.0.1:3103/" \
  "Catering:http://127.0.0.1:3104/" \
  "ERP:http://127.0.0.1:3105/" \
  "Approval:http://127.0.0.1:3106/login"; do
  name="${item%%:*}"
  url="${item#*:}"
  if [[ "$MODE" != "full" && "$name" != "Portfolio" ]]; then
    continue
  fi
  code=$(curl -sS -o /dev/null -w "%{http_code}" --max-time 15 "$url" || echo "ERR")
  printf "  %-10s -> HTTP %s (%s)\n" "$name" "$code" "$url"
done

echo ""
echo "Selesai! Langkah cutover dari WordPress di Cloudflare Zero Trust -> Tunnel:"
echo "  1. Pastikan backup WordPress (files + MariaDB) sudah aman."
echo "  2. Ubah Public Hostname educatech.my.id & www.educatech.my.id:"
echo "       dari http://localhost:80  ->  http://127.0.0.1:3080"
echo "  3. (Opsional) Jika ingin arsip WordPress tetap bisa diakses, buat blog.educatech.my.id -> http://localhost:80"
echo "  4. Tambahkan subdomain demo: hrms (:3101), connect (:3102), lms (:3103), catering (:3104), erp (:3105), approval (:3106)"
echo "  5. Klik Purge Everything di Cloudflare Caching."
