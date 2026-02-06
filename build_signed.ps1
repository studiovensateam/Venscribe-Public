$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content "c:\Users\puven\.tauri\venscribe.key" -Raw
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "112300"
Write-Host ">>> STARTING RELIABLE SIGNED TAURI BUILD <<<"
npm run tauri build -- --verbose
