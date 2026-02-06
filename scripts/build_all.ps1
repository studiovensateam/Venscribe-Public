# Venscribe Build Script
# This script builds both the backend and frontend in one go

$ErrorActionPreference = "Stop"

Write-Host "========================================"
Write-Host "    Venscribe Unified Build Script"
Write-Host "========================================"
Write-Host ""

$RootDir = Split-Path -Parent $PSScriptRoot
$BackendDir = $RootDir
$FrontendDir = $RootDir
$ResourcesBackendDir = Join-Path $RootDir "src-tauri\resources\backend"

# Step 1: Build Backend
Write-Host "[1/3] Building Python Backend..."
Push-Location $BackendDir
try {
    & .\venv\Scripts\python.exe build_backend.py
    if ($LASTEXITCODE -ne 0) {
        throw "Backend build failed!"
    }
}
finally {
    Pop-Location
}
Write-Host "✓ Backend built successfully"
Write-Host ""

# Step 2: Copy Backend to Frontend Resources
Write-Host "[2/3] Copying backend to frontend resources..."
$BuiltBackendDir = Join-Path $BackendDir "dist\venscribe-engine"

if (Test-Path $ResourcesBackendDir) {
    Remove-Item -Path $ResourcesBackendDir -Recurse -Force
}
New-Item -Path $ResourcesBackendDir -ItemType Directory -Force | Out-Null
Copy-Item -Path "$BuiltBackendDir\*" -Destination $ResourcesBackendDir -Recurse -Force
Write-Host "✓ Backend copied to frontend resources"
Write-Host ""

# Step 3: Build Tauri App
Write-Host "[3/3] Building Tauri Frontend..."
Push-Location $FrontendDir
try {
    npm run tauri build
    if ($LASTEXITCODE -ne 0) {
        throw "Frontend build failed!"
    }
}
finally {
    Pop-Location
}
Write-Host "✓ Frontend built successfully"
Write-Host ""

# Done!
$InstallerPath = Get-ChildItem -Path "$FrontendDir\src-tauri\target\release\bundle\*\Venscribe*.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
if ($InstallerPath) {
    Write-Host "========================================"
    Write-Host "    BUILD COMPLETE!"
    Write-Host "========================================"
    Write-Host "Installer: $($InstallerPath.FullName)"
}
else {
    Write-Host "Build complete. Check src-tauri/target/release/bundle/ for output."
}
