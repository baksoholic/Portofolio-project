#!/usr/bin/env bash
set -euo pipefail

echo "=== Setup Server Ubuntu untuk Catering App (Docker + Cloudflare Tunnel) ==="

# 1. Install Docker Engine & Docker Compose plugin jika belum ada
if ! command -v docker >/dev/null 2>&1; then
  echo "[1/4] Menginstall Docker Engine dan Docker Compose plugin..."
  sudo apt-get update
  sudo apt-get install -y ca-certificates curl gnupg
  sudo install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  sudo chmod a+r /etc/apt/keyrings/docker.gpg

  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
    sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

  sudo apt-get update
  sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  sudo usermod -aG docker "$USER" || true
  echo "Docker berhasil diinstall."
else
  echo "[1/4] Docker sudah terinstall: $(docker --version)"
fi

# 2. Pastikan berada di root project
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

# 3. Siapkan file .env jika belum ada
if [ ! -f .env ]; then
  echo "[2/4] Membuat file .env dari .env.docker.example..."
  cp .env.docker.example .env
  RANDOM_SECRET="$(openssl rand -hex 32 2>/dev/null || date +%s%N | sha256sum | awk '{print $1}')"
  sed -i "s|GANTI_DENGAN_SECRET_ACAK_MINIMAL_32_KARAKTER|${RANDOM_SECRET}|g" .env
  echo ""
  echo "PENTING: File .env baru telah dibuat."
  echo "Silakan edit .env terlebih dahulu untuk mengisi:"
  echo "  - CORS_ORIGINS (domain Anda)"
  echo "  - ADMIN_EMAIL & ADMIN_PASSWORD"
  echo "  - CLOUDFLARE_TUNNEL_TOKEN (dari Cloudflare Zero Trust)"
  echo ""
  echo "Setelah selesai edit, jalankan ulang:"
  echo "  docker compose --profile tunnel up -d --build"
  exit 0
fi

# 4. Cek apakah CLOUDFLARE_TUNNEL_TOKEN sudah diisi
TOKEN="$(grep -E '^CLOUDFLARE_TUNNEL_TOKEN=' .env | cut -d'=' -f2- || true)"
if [ -z "$TOKEN" ] || [[ "$TOKEN" == *"TOKEN_CLOUDFLARE_TUNNEL_ANDA"* ]]; then
  echo "[3/4] Menjalankan stack LOKAL tanpa Cloudflare Tunnel (token belum diisi)..."
  docker compose up -d --build
  echo "[4/4] Selesai! Aplikasi aktif di http://127.0.0.1:$(grep -E '^FRONTEND_PORT=' .env | cut -d'=' -f2- || echo 8080)"
else
  echo "[3/4] Menjalankan stack PRODUKSI dengan Cloudflare Tunnel..."
  docker compose --profile tunnel up -d --build
  echo "[4/4] Selesai! Cek status container dengan: docker compose --profile tunnel ps"
fi
