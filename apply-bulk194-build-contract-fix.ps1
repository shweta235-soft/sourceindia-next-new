# SourceIndia BULK194 targeted test + build unblocker.
# Fixes one TypeScript type mismatch from BULK182 and one overly strict BULK194 test assertion.
# Compatible with Windows PowerShell 5.1. Does NOT change SQL, HTTP handlers, auth, DB or React.
# Preserves existing GET dispatch (including BULK146); does not claim authenticated parity.
param([string]$Project='E:\nextjs\sourceindia-next-new')
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = (Resolve-Path -LiteralPath $Project -ErrorAction Stop).Path
if (-not (Test-Path -LiteralPath (Join-Path $root 'package.json') -PathType Leaf) -or
    -not (Test-Path -LiteralPath (Join-Path $root '.git') -PathType Container)) {
  throw 'BULK194 fix: Run against the Next.js project root (package.json and .git required).'
}
$serviceRel = 'src/lib/localBulk182EnquirySubmissions.ts'
$testRel = 'scripts/bulk194-newsletter-histories.test.mjs'
$servicePath = Join-Path $root $serviceRel
$testPath = Join-Path $root $testRel
$countRoute = Join-Path $root 'src/app/v2/api/newsletter_histories/count/route.ts'
$serverRoute = Join-Path $root 'src/app/v2/api/newsletter_histories/server-side/route.ts'
foreach ($path in @($servicePath,$testPath,$countRoute,$serverRoute)) {
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {throw ('BULK194 fix: prerequisite file missing: ' + $path)}
}

$enc = New-Object System.Text.UTF8Encoding($false)
$serviceBytes = [System.IO.File]::ReadAllBytes($servicePath)
$testBytes = [System.IO.File]::ReadAllBytes($testPath)
$service = $enc.GetString($serviceBytes)
$testSource = $enc.GetString($testBytes)

# Confirm both source files are the precise implementations this patch is meant for.
$oldType = 'let actor:RowDataPacket|undefined,linkedId=userId;'
$newType = 'let actor:Obj|undefined,linkedId=userId;'
if (-not $service.Contains('type Obj=Record<string,unknown>;') -or
    -not $service.Contains('actor={id:created.insertId,fname:guestName') -or
    -not $service.Contains("SELECT user_id AS id,fname,lname,email,mobile,company_id FROM users")) {
  throw 'BULK194 fix: BULK182 service shape differs; no changes made.'
}
$oldAssertion = '/export async function GET\(/'
$newAssertion = '/export\s+(?:async\s+)?function\s+GET\s*\(/'
if (-not $testSource.Contains("test('both original GET route signatures are mapped'" ) -or
    -not $testSource.Contains('newsletterHistoriesCount\(req\)') -or
    -not $testSource.Contains('newsletterHistoriesServerSide\(req\)')) {
  throw 'BULK194 fix: contract test shape differs; no changes made.'
}
foreach ($routePath in @($countRoute,$serverRoute)) {
  $routeText = [System.IO.File]::ReadAllText($routePath)
  if ($routeText -notmatch 'export\s+(?:async\s+)?function\s+GET\s*\(') {
    throw ('BULK194 fix: existing GET export missing; refusing to change test: ' + $routePath)
  }
}

function Count-Literal([string]$InputText,[string]$Needle) {
  $n=0;$offset=0
  while ($true) {
    $i=$InputText.IndexOf($Needle,$offset,[System.StringComparison]::Ordinal)
    if ($i -lt 0) {return $n}
    $n++;$offset=$i+$Needle.Length
  }
}

$oldTypeCount = Count-Literal $service $oldType
$newTypeCount = Count-Literal $service $newType
if (($oldTypeCount -ne 1 -or $newTypeCount -ne 0) -and ($oldTypeCount -ne 0 -or $newTypeCount -ne 1)) {
  throw 'BULK194 fix: ambiguous BULK182 actor type; no changes made.'
}
$oldTestCount = Count-Literal $testSource $oldAssertion
$newTestCount = Count-Literal $testSource $newAssertion
if (($oldTestCount -ne 2 -or $newTestCount -ne 0) -and ($oldTestCount -ne 0 -or $newTestCount -ne 2)) {
  throw 'BULK194 fix: expected exactly two GET assertions, either original or patched; no changes made.'
}

$applyType = ($oldTypeCount -eq 1)
$applyTest = ($oldTestCount -eq 2)
if (-not $applyType -and -not $applyTest) {
  Write-Host 'BULK194 targeted fix already applied; no files changed.' -ForegroundColor Green
  exit 0
}
$serviceUpdated = if ($applyType) {$service.Replace($oldType,$newType)} else {$service}
$testUpdated = if ($applyTest) {$testSource.Replace($oldAssertion,$newAssertion)} else {$testSource}
# Pre-verify exact transformations; do not alter route files or any unrelated content.
if ((Count-Literal $serviceUpdated $newType) -ne 1 -or
    (Count-Literal $testUpdated $newAssertion) -ne 2 -or
    (Count-Literal $testUpdated $oldAssertion) -ne 0) {
  throw 'BULK194 fix: pre-write validation failed; no changes made.'
}
$written = New-Object 'System.Collections.Generic.List[string]'
try {
  if ($applyType) {
    [System.IO.File]::WriteAllText($servicePath,$serviceUpdated,$enc)
    $written.Add($servicePath)
  }
  if ($applyTest) {
    [System.IO.File]::WriteAllText($testPath,$testUpdated,$enc)
    $written.Add($testPath)
  }
  if (([System.IO.File]::ReadAllText($servicePath)).IndexOf($newType,[System.StringComparison]::Ordinal) -lt 0 -or
      ([System.IO.File]::ReadAllText($testPath)).IndexOf($newAssertion,[System.StringComparison]::Ordinal) -lt 0) {
    throw 'BULK194 fix: post-write verification failed.'
  }
  Write-Host ('PASS: BULK194 test + BULK182 TypeScript fix applied to ' + $written.Count + ' file(s).') -ForegroundColor Green
  Write-Host 'Changes: actor type RowDataPacket -> Obj; test accepts sync/async GET wrappers.'
  Write-Host 'Existing BULK146 GET handlers, runtime queries, permissions and response logic unchanged.'
  Write-Host 'NOTE: BULK194 new helper is not necessarily the one used by pre-existing GET routes. Authenticated parity remains pending.'
  Write-Host 'Run: node --test scripts/bulk194-newsletter-histories.test.mjs'
  Write-Host 'Run: npm run build'
} catch {
  foreach ($path in $written) {
    if ($path -eq $servicePath) { [System.IO.File]::WriteAllBytes($servicePath,$serviceBytes) }
    if ($path -eq $testPath) { [System.IO.File]::WriteAllBytes($testPath,$testBytes) }
  }
  throw
}
