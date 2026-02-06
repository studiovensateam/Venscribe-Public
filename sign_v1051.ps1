$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "112300"
$key = @"
$(Get-Content "c:\Users\puven\.tauri\venscribe.key" -Raw)
"@
npx tauri signer sign -k $key "src-tauri/target/release/bundle/msi/Venscribe_10.5.1_x64_en-US.msi.zip" > signature_v1051_raw.txt
