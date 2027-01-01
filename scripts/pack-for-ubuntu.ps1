# ==============================================================================
# scripts/pack-for-ubuntu.ps1
# Membuat arsip bersih educatech-bundle.tar.gz untuk di-upload ke /opt/educatech
# di server Ubuntu. Mengecualikan 8 folder proyek asli, node_modules, vendor,
# .venv, .env lokal, file database, build cache, dan log.
# ==============================================================================

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$OutFile = Join-Path $Root "educatech-bundle.tar.gz"

if (Test-Path $OutFile) {
    Remove-Item $OutFile -Force
}

$Include = @(
    "src",
    "prisma",
    "scripts",
    "demos",
    "package.json",
    "package-lock.json",
    "next.config.ts",
    "tsconfig.json",
    "tailwind.config.ts",
    "postcss.config.mjs",
    "eslint.config.mjs",
    "Dockerfile",
    "docker-compose.yml",
    "docker-compose.light.yml",
    "docker-compose.subdomains.yml",
    "Caddyfile",
    "Caddyfile.subdomains.example",
    "nginx.conf.subdomain.example",
    ".env.example",
    ".dockerignore",
    "README.md"
) | Where-Object { Test-Path (Join-Path $Root $_) }

$Excludes = @(
    "--exclude=node_modules",
    "--exclude=*/node_modules",
    "--exclude=vendor",
    "--exclude=*/vendor",
    "--exclude=.venv",
    "--exclude=*/.venv",
    "--exclude=.next",
    "--exclude=*/.next",
    "--exclude=.logs",
    "--exclude=.tools",
    "--exclude=uploads",
    "--exclude=.env",
    "--exclude=*/.env",
    "--exclude=.env.local",
    "--exclude=*.db",
    "--exclude=*.db-journal",
    "--exclude=*.db-shm",
    "--exclude=*.db-wal",
    "--exclude=*.sqlite",
    "--exclude=build",
    "--exclude=dist",
    "--exclude=*.tsbuildinfo",
    "--exclude=demos/approval/public/build"
)

Push-Location $Root
try {
    & tar.exe -czf $OutFile @Excludes @Include
    $SizeMB = [math]::Round((Get-Item $OutFile).Length / 1MB, 2)
    Write-Host "Arsip bersih berhasil dibuat: $OutFile ($SizeMB MB)" -ForegroundColor Green
    Write-Host "Upload ke Ubuntu dengan:"
    Write-Host "  scp educatech-bundle.tar.gz baksoholic@<IP_SERVER>:/tmp/"
    Write-Host "Lalu di Ubuntu:"
    Write-Host "  sudo mkdir -p /opt/educatech && sudo chown -R `$USER:`$USER /opt/educatech"
    Write-Host "  tar -xzf /tmp/educatech-bundle.tar.gz -C /opt/educatech"
    Write-Host "  cd /opt/educatech && chmod +x scripts/deploy-ubuntu-light.sh && ./scripts/deploy-ubuntu-light.sh full"
} finally {
    Pop-Location
}
