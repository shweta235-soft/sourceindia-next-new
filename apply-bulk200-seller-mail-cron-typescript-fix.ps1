# BULK200 targeted TypeScript compile fix for seller mail cron.
# Windows PowerShell 5.1-compatible. Edits exactly one existing Next.js helper.
# No network requests, DB writes, sends, schema changes, or original React modifications.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = (Get-Location).Path
if (-not [IO.File]::Exists((Join-Path $root 'package.json'))) {
  throw 'Run from SourceIndia Next.js project root (package.json missing).'
}
if (-not [IO.File]::Exists((Join-Path $root 'scripts/bulk200-targeted.test.mjs'))) {
  throw 'BULK200 tests not found. Apply BULK200 installer first.'
}
$relative = 'src/lib/localBulk200SellerMailCron.ts'
$path = Join-Path $root $relative
if (-not [IO.File]::Exists($path)) { throw ('BULK200 helper not found: ' + $relative) }

function Get-Sha256([byte[]] $bytes) {
  $hasher = [Security.Cryptography.SHA256]::Create()
  try { return ([BitConverter]::ToString($hasher.ComputeHash($bytes))).Replace('-', '') }
  finally { $hasher.Dispose() }
}

$originalBytes = [IO.File]::ReadAllBytes($path)
$originalSha = 'ECC84D0FC07D96FBB084D38AEA9C9BDDC5659C31E15C2388525D9D1C2FC42C2F'
$currentSha = Get-Sha256 $originalBytes
$utf8 = New-Object System.Text.UTF8Encoding($false)

$oldSender = "from:'SourceIndia QA <qa@localhost.invalid>',to:sink,subject,html,"
$newSender = "from:{name:'SourceIndia QA',address:'qa@localhost.invalid'},to:sink,subject,html,"
$oldAcceptance = "if(!Array.isArray(result.accepted)||!result.accepted.length)throw Error('QA_CAPTURE_NOT_ACCEPTED');"
$newAcceptance = "if(typeof result!=='object'||result===null||!('accepted' in result)||!Array.isArray(result.accepted)||result.accepted.length===0)throw Error('QA_CAPTURE_NOT_ACCEPTED');"

# Calculate expected new-file fingerprint from the known, installer-authored original.
$oldText = $utf8.GetString($originalBytes)
$alreadyFixed = $oldText.Contains($newSender) -and $oldText.Contains($newAcceptance) -and
  (-not $oldText.Contains($oldSender)) -and (-not $oldText.Contains($oldAcceptance))

if ($alreadyFixed) {
  Write-Host 'BULK200 seller mail TypeScript fix already present. Nothing overwritten.' -ForegroundColor Green
  & node --test 'scripts/bulk200-targeted.test.mjs'
  if ($LASTEXITCODE -ne 0) { throw 'BULK200 tests failed.' }
  exit 0
}

if ($currentSha -ne $originalSha) {
  throw ('Unexpected changes in ' + $relative + '. Refusing to overwrite. Current SHA256: ' + $currentSha)
}

if (([regex]::Matches($oldText, [regex]::Escape($oldSender))).Count -ne 1 -or
    ([regex]::Matches($oldText, [regex]::Escape($oldAcceptance))).Count -ne 1) {
  throw 'Expected two original TypeScript expressions not found exactly once. No file changed.'
}

$newText = $oldText.Replace($oldSender, $newSender).Replace($oldAcceptance, $newAcceptance)
$newBytes = $utf8.GetBytes($newText)
$expectedChangedSender = $newText.Contains($newSender) -and $newText.Contains($newAcceptance)
if (-not $expectedChangedSender -or $newText.Contains($oldSender) -or $newText.Contains($oldAcceptance)) {
  throw 'Internal patch validation failed. No file changed.'
}

try {
  [IO.File]::WriteAllBytes($path, $newBytes)
  if ((Get-Sha256 ([IO.File]::ReadAllBytes($path))) -ne (Get-Sha256 $newBytes)) {
    throw 'Readback checksum mismatch.'
  }
  & node --test 'scripts/bulk200-targeted.test.mjs'
  if ($LASTEXITCODE -ne 0) { throw 'BULK200 contract test failed.' }
  Write-Host 'BULK200 SELLER MAIL CRON TYPESCRIPT FIX: APPLIED' -ForegroundColor Green
  Write-Host 'Edited only src/lib/localBulk200SellerMailCron.ts (sender address typing + unknown result narrowing).'
  Write-Host 'No HTTP calls, DB writes, SMTP sends or schema changes were made.'
  Write-Host 'NEXT: npm run build; then node scripts/check-bulk200-safe-http.mjs with npm run dev running.'
} catch {
  $problem = $_
  try { [IO.File]::WriteAllBytes($path, $originalBytes) }
  catch { Write-Warning ('Could not restore original helper after failure: ' + $relative) }
  throw $problem
}
