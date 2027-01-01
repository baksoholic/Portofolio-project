# ==============================================================================
# scripts/stop-all-demos.ps1
# Menghentikan seluruh service lokal yang dijalankan start-all-demos.ps1
# ==============================================================================

$Root = Split-Path -Parent $PSScriptRoot
$PidFile = Join-Path $Root "demos\.logs\pids.json"

if (Test-Path $PidFile) {
    $Entries = Get-Content $PidFile -Raw | ConvertFrom-Json
    foreach ($Entry in $Entries) {
        if ($Entry.pid) {
            Stop-Process -Id $Entry.pid -Force -ErrorAction SilentlyContinue
            & taskkill /PID $Entry.pid /T /F 2>$null | Out-Null
            Write-Host "Stopped $($Entry.name) (PID $($Entry.pid))" -ForegroundColor Yellow
        }
    }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
} else {
    Write-Host "Tidak ada file pids.json ditemukan."
}
