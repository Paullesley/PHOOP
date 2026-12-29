param([switch]$Verify)
$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:LOCALAPPDATA 'TempoAir'
$path = Join-Path $folder 'circle-owner.json'
if (!(Test-Path -LiteralPath $path)) {
    throw 'Original Windows owner record unavailable. Use your saved Tempo key.'
}
$record = Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
$stored = ConvertTo-SecureString $record.protected
$key = [System.Net.NetworkCredential]::new('', $stored).Password
$sha = [System.Security.Cryptography.SHA256]::Create()
$digest = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($key))).Replace('-','').ToLowerInvariant()
$sha.Dispose()
if ($digest -ne $record.digest) {throw 'Owner key verification failed.'}
if ($Verify) {Write-Output 'Owner key verified in Windows protected storage.';exit}
Write-Host 'Tempo owner sign-in' -ForegroundColor Cyan
Write-Host 'Keep this key private. Use More > Manage group to invite friends.'
Write-Host 'Save a backup in your password manager.'
Write-Host ''
Write-Host $key
Write-Host ''
if ((Read-Host 'Copy to clipboard? Only do this on a private device [y/N]') -eq 'y') {
    Set-Clipboard -Value $key
    Write-Host 'Copied. Paste it into the Tempo sign-in box. Clear the clipboard when done.'
}
