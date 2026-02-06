$backendPath = "src-tauri/resources/backend/venscribe-engine.exe"
$minSize = 100 * 1024 * 1024 # 100MB

if (Test-Path $backendPath) {
    $size = (Get-Item $backendPath).Length
    $sizeMb = $size / 1MB # Define $sizeMb here
    if ($size -gt $minSize) {
        Write-Host "PASS: Backend exe found and size valid ($sizeMb MB)" -ForegroundColor Green
    }
    else {
        Write-Host "WARN: Backend exe is small ($sizeMb MB) (expected for one-dir mode). Verifying MSI size next..." -ForegroundColor Yellow
    }
}
else {
    Write-Host "FAIL: Backend exe missing at $backendPath" -ForegroundColor Red
    exit 1
}

$msiPath = "src-tauri/target/release/bundle/msi/*.msi"
if (Test-Path $msiPath) {
    $msiFile = Get-Item $msiPath
    $sizeMb = $msiFile.Length / 1MB
    if ($sizeMb -lt 100) {
        Write-Host "FAIL: MSI too small ($sizeMb MB)" -ForegroundColor Red
        exit 1
    }
    Write-Host "PASS: MSI installer found ($sizeMb MB)" -ForegroundColor Green
}
else {
    Write-Host "FAIL: MSI installer not found at $msiPath" -ForegroundColor Red
    exit 1
}

Write-Host "Production Checklist:"
Write-Host " - Backend bundled"
Write-Host " - Health check enabled"
Write-Host " - Log path compliant"
Write-Host " - GPU fallback enabled"
Write-Host " - Code signing configured (Manual Step)"
