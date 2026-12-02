# SourceIndia BULK201 checkpoint: resolve the remaining BULK200 seller mail TypeScript excess-property error.
# Windows PowerShell 5.1 compatible. Exactly one Next.js helper; no DB, SMTP, network, schema, or React changes.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = (Get-Location).Path
if (-not [IO.File]::Exists((Join-Path $root 'package.json'))) {
  throw 'Run this script from the SourceIndia Next.js project root (package.json missing).'
}
$relative = 'src/lib/localBulk200SellerMailCron.ts'
$path = Join-Path $root $relative
$testFile = Join-Path $root 'scripts/bulk200-targeted.test.mjs'
if (-not [IO.File]::Exists($path) -or -not [IO.File]::Exists($testFile)) {
  throw 'BULK200 helper or contract test is missing. No files changed.'
}

function Get-Hash([byte[]]$bytes) {
  $sha = [Security.Cryptography.SHA256]::Create()
  try { return ([BitConverter]::ToString($sha.ComputeHash($bytes))).Replace('-', '') }
  finally { $sha.Dispose() }
}

$utf8 = New-Object System.Text.UTF8Encoding($false)
$original = [IO.File]::ReadAllBytes($path)
$originalHash = Get-Hash $original
# This is the exact result of apply-bulk200-seller-mail-cron-typescript-fix.ps1.
$expectedHash = 'FB1A2DF4210D4AE9C6926E0058F5F015CEEB5089395D3DC4472AADACC67F10DB'
$text = $utf8.GetString($original)

$before = @'
    const result=await transport.sendMail({from:{name:'SourceIndia QA',address:'qa@localhost.invalid'},to:sink,subject,html,
     headers:{'X-SourceIndia-QA-Only':'true','X-SourceIndia-Queue-ID':String(job.id)}});
'@
$after = @'
    const message={from:{name:'SourceIndia QA',address:'qa@localhost.invalid'},to:sink,subject,html,
     headers:{'X-SourceIndia-QA-Only':'true','X-SourceIndia-Queue-ID':String(job.id)}};
    const result=await transport.sendMail(message);
'@

if ($text.Contains($after) -and -not $text.Contains($before)) {
  Write-Host 'BULK201 seller mail headers TypeScript correction is already installed.' -ForegroundColor Green
  exit 0
}
if ($originalHash -ne $expectedHash) {
  throw ('Unexpected changes in ' + $relative + '. Refusing to overwrite. SHA256=' + $originalHash)
}
if (([regex]::Matches($text, [regex]::Escape($before))).Count -ne 1) {
  throw 'The expected sendMail block was not found exactly once. No file changed.'
}
if (-not $text.Contains("if(typeof result!=='object'||result===null||!('accepted' in result)")) {
  throw 'Previous result-type narrowing fix was not found. No file changed.'
}

# Nodemailer supports headers at runtime; storing the message in a variable avoids an
# incorrect excess-property error from the project ambient MailOptions declaration.
# The local QA SMTP sink, forced recipient, QA subject, and safety gates are preserved.
$patched = $text.Replace($before, $after)
$patchedBytes = $utf8.GetBytes($patched)
if ($patched -eq $text -or -not $patched.Contains('await transport.sendMail(message);')) {
  throw 'Internal patch validation failed. No file changed.'
}

try {
  [IO.File]::WriteAllBytes($path, $patchedBytes)
  if ((Get-Hash ([IO.File]::ReadAllBytes($path))) -ne (Get-Hash $patchedBytes)) {
    throw 'File readback mismatch.'
  }
  & node --test 'scripts/bulk200-targeted.test.mjs'
  if ($LASTEXITCODE -ne 0) { throw 'BULK200 contract test failed.' }
  Write-Host 'BULK201 CHECKPOINT FIX: APPLIED' -ForegroundColor Green
  Write-Host 'Fixed only sendMail MailOptions excess-property typing; QA SMTP headers preserved.'
  Write-Host 'No HTTP requests, database changes or SMTP deliveries executed by this installer.'
  Write-Host 'NEXT: npm run build; node --test scripts/bulk201-buyers.test.mjs'
} catch {
  $errorToRaise = $_
  try { [IO.File]::WriteAllBytes($path, $original) }
  catch { Write-Warning ('Could not restore ' + $relative) }
  throw $errorToRaise
}
