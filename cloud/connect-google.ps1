# Run from PowerShell on the Windows PC used to manage Tempo.
param([string]$ClientFile, [switch]$ValidateOnly, [switch]$FromStdin)
$ErrorActionPreference='Stop'
$redirect='https://YOUR_APP_URL/fitbit/callback'
try {
  if ($FromStdin) {
    $client=([Console]::In.ReadToEnd() | ConvertFrom-Json).web
  } else {
    $client=(Get-Content -Raw -LiteralPath $ClientFile | ConvertFrom-Json).web
  }
} catch { throw 'Cannot read the Google web client JSON. Download the original file again.' }
if ($client.client_id -isnot [string] -or $client.client_id -cnotmatch '^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$' -or
    $client.client_secret -isnot [string] -or $client.client_secret -cnotmatch '^[A-Za-z0-9_-]{16,256}$' -or
    $client.redirect_uris -cnotcontains $redirect) {
  throw "Expected a Google web application client with redirect URI $redirect"
}
if ($ValidateOnly) {Write-Output 'Web client format and redirect match Tempo.'; return}
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
  $env:WRANGLER_SEND_METRICS='false'
  $env:WRANGLER_HIDE_BANNER='true'
  $env:CLOUDFLARE_ACCOUNT_ID='YOUR_CLOUDFLARE_ACCOUNT_ID'
  $folder=Join-Path $env:LOCALAPPDATA TempoAir
  $file=Join-Path $folder 'tempo-google-box.dpapi'
  if (!(Test-Path -LiteralPath $file)) {
    $inventory=& npx.cmd --yes wrangler@4.177.0 secret list --name tempo --format json
    if ($LASTEXITCODE -ne 0 -or !$inventory) { throw 'Could not verify existing Worker secrets.' }
    $items=$inventory -join [Environment]::NewLine | ConvertFrom-Json
    if ($items.name -contains 'TEMPO_GOOGLE') { throw 'Use the original Windows profile. The existing encryption key is required.' }
    New-Item -ItemType Directory -Path $folder -Force | Out-Null
    $bytes=New-Object byte[] 32
    $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $protected=ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
    $protected | ConvertFrom-SecureString | Out-File -LiteralPath $file -Encoding ascii -NoClobber
  }
  $key=Get-Content -LiteralPath $file | ConvertTo-SecureString
  $box=([pscredential]::new('tempo',$key)).GetNetworkCredential().Password
  if ([Convert]::FromBase64String($box).Length -ne 32) {throw 'Incorrect encryption key size.'}
  $config=@{client_id=$client.client_id;client_secret=$client.client_secret;redirect_uri=$redirect;box=$box}
  $config | ConvertTo-Json -Compress | & npx.cmd --yes wrangler@4.177.0 secret put TEMPO_GOOGLE --name tempo
  if ($LASTEXITCODE -ne 0) {throw 'The Worker secret update failed.'}
  Write-Output 'Installed. Open More > Fitbit in your Tempo account.'
} finally { Pop-Location }
