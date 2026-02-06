# Venscribe Binary Signing Automation
# Usage: .\sign_binaries.ps1 -CertPath "C:\path\to\cert.pfx" -Password "YourPassword"

param (
    [Parameter(Mandatory = $true)]
    [string]$CertPath,
    
    [Parameter(Mandatory = $true)]
    [string]$Password
)

$targetBinaries = @(
    "src-tauri\target\release\venscribe.exe",
    "src-tauri\resources\backend\venscribe-engine.exe",
    "src-tauri\target\release\bundle\msi\Venscribe_*.msi"
)

$timestampServer = "http://timestamp.digicert.com"

Write-Host ">>> Starting Venscribe Binary Signing Process" -ForegroundColor Cyan

foreach ($pattern in $targetBinaries) {
    $files = Get-ChildItem -Path $pattern -ErrorAction SilentlyContinue
    if ($null -eq $files) {
        Write-Warning "No files found matching: $pattern"
        continue
    }

    foreach ($file in $files) {
        Write-Host "Signing: $($file.FullName)" -ForegroundColor Yellow
        
        # Using signtool.exe (Assumes Windows SDK is installed)
        & "signtool.exe" sign /f $CertPath /p $Password /tr $timestampServer /td sha256 /fd sha256 $file.FullName
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host "SUCCESS: Signed $($file.Name)" -ForegroundColor Green
        }
        else {
            Write-Error "FAILED to sign $($file.Name)"
        }
    }
}

Write-Host ">>> Signing Process Complete" -ForegroundColor Cyan
