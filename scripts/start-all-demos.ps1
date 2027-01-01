# ==============================================================================
# scripts/start-all-demos.ps1
# Menjalankan Portofolio Educatech (:3000) + 6 Aplikasi Demo Asli (white-label)
# secara lokal di Windows dengan database dummy terisolasi.
# ==============================================================================

$ErrorActionPreference = "Continue"
$Root = Split-Path -Parent $PSScriptRoot
$VenvPy = Join-Path $Root "demos\.venv\Scripts\python.exe"
$LogDir = Join-Path $Root "demos\.logs"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

# Locate PHP 8.4 installed via winget (or PATH)
$PhpExe = (Get-Command php -ErrorAction SilentlyContinue).Source
if (-not $PhpExe) {
    $Found = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Filter "php.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($Found) { $PhpExe = $Found.FullName }
}

function Start-Svc($Name, $WorkDir, $FilePath, $Arguments) {
    Write-Host "Starting $Name ..." -ForegroundColor Cyan
    $OutLog = Join-Path $LogDir "$Name.out.log"
    $ErrLog = Join-Path $LogDir "$Name.err.log"
    $Proc = Start-Process -FilePath $FilePath -ArgumentList $Arguments -WorkingDirectory $WorkDir -PassThru -WindowStyle Hidden -RedirectStandardOutput $OutLog -RedirectStandardError $ErrLog
    return [PSCustomObject]@{ name = $Name; pid = $Proc.Id }
}

$Pids = @()

# 0. Main Portfolio (http://localhost:3000)
$Pids += Start-Svc "portfolio-web" $Root "npm.cmd" @("run", "dev")

# 1. HRMS (BE :8101, FE :3101)
$Pids += Start-Svc "hrms-api" (Join-Path $Root "demos\hrms\backend") $VenvPy @("-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", "8101")
$Pids += Start-Svc "hrms-web" (Join-Path $Root "demos\hrms\frontend") "npm.cmd" @("run", "dev", "--", "--host", "127.0.0.1", "--port", "3101")

# 2. Connect Suite (Fullstack Next.js :3102)
$Pids += Start-Svc "connect-web" (Join-Path $Root "demos\connect") "npm.cmd" @("run", "dev", "--", "-p", "3102")

# 3. LMS (BE :8103, FE :3103)
$Pids += Start-Svc "lms-api" (Join-Path $Root "demos\lms\backend") $VenvPy @("-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", "8103")
$Pids += Start-Svc "lms-web" (Join-Path $Root "demos\lms\frontend") "npm.cmd" @("run", "dev", "--", "--host", "127.0.0.1", "--port", "3103")

# 4. Catering (BE :8104, FE :3104)
$Pids += Start-Svc "catering-api" (Join-Path $Root "demos\catering\backend") $VenvPy @("-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", "8104")
$Pids += Start-Svc "catering-web" (Join-Path $Root "demos\catering\frontend") "npm.cmd" @("start")

# 5. Mini-ERP (BE :8105, FE :3105)
$Pids += Start-Svc "erp-api" (Join-Path $Root "demos\mini-erp\backend") $VenvPy @("-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", "8105")
$Pids += Start-Svc "erp-web" (Join-Path $Root "demos\mini-erp\frontend") "npm.cmd" @("run", "dev", "--", "--host", "127.0.0.1", "--port", "3105")

# 6. Approval Workflow (Laravel 12 :3106)
if ($PhpExe) {
    $Pids += Start-Svc "approval-web" (Join-Path $Root "demos\approval") $PhpExe @("artisan", "serve", "--host=127.0.0.1", "--port=3106")
} else {
    Write-Warning "PHP tidak ditemukan; demos/approval dilewati."
}

$Pids | ConvertTo-Json | Set-Content -Path (Join-Path $LogDir "pids.json") -Encoding UTF8

Write-Host ""
Write-Host "Semua service dimulai di background. Log tersimpan di demos\.logs\" -ForegroundColor Green
Write-Host "  Portfolio & CMS : http://localhost:3000"
Write-Host "  HRMS Demo       : http://localhost:3101  (API :8101)"
Write-Host "  Connect Demo    : http://localhost:3102"
Write-Host "  LMS Demo        : http://localhost:3103  (API :8103)"
Write-Host "  Catering Demo   : http://localhost:3104  (API :8104)"
Write-Host "  Mini-ERP Demo   : http://localhost:3105  (API :8105)"
Write-Host "  Approval Demo   : http://localhost:3106"
Write-Host "Untuk menghentikan semua service: .\scripts\stop-all-demos.ps1"
