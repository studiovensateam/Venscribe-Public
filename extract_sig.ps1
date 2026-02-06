$file = "signature_output.txt"
$lines = Get-Content $file
$found = $false
$sigLines = @()
foreach ($line in $lines) {
    if ($line -like "*Public signature:*") {
        $found = $true
        continue
    }
    if ($found) {
        if ($line.Trim() -eq "" -or $line -like "*Make sure to include*") {
            break
        }
        $sigLines += $line.Trim()
    }
}
if ($sigLines.Count -gt 0) {
    $sigLines -join "`n" | Out-File "src-tauri/target/release/bundle/msi/Venscribe_10.5.0_x64_en-US.msi.zip.sig" -Encoding utf8
    Write-Host "SUCCESS: Signature saved."
}
else {
    Write-Host "ERROR: Could not find signature lines."
}
