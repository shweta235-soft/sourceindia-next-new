# SourceIndia: BULK170 build unblocker (BULK168 RowDataPacket typing only)
# Compatible with Windows PowerShell 5.1. Does not access the database.
$ErrorActionPreference = 'Stop'

$root = (Get-Location).Path
$packagePath = Join-Path $root 'package.json'
$target = Join-Path $root 'src/lib/localBulk168Buyers.ts'

if (-not (Test-Path -LiteralPath $packagePath -PathType Leaf)) {
    throw 'Run this script from the SourceIndia Next.js project root (package.json missing).'
}
if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
    throw ('BULK168 service file not found: ' + $target)
}

$before = 'const values=(r:RowDataPacket)=>({'
$after = 'const values=(r:RowDataPacket):RowDataPacket=>({'
$originalBytes = [System.IO.File]::ReadAllBytes($target)
$source = [System.Text.Encoding]::UTF8.GetString($originalBytes)

if ($source.Contains($after)) {
    if ($source.Contains($before)) {
        throw 'Both old and patched signatures are present; refusing to change an ambiguous file.'
    }
    Write-Host 'BULK168 type fix is already installed. No files changed.' -ForegroundColor Green
    exit 0
}

$position = $source.IndexOf($before, [System.StringComparison]::Ordinal)
if ($position -lt 0) {
    throw 'Expected BULK168 values() signature not found. File may differ; refusing an unsafe replacement.'
}
$secondPosition = $source.IndexOf($before, $position + $before.Length, [System.StringComparison]::Ordinal)
if ($secondPosition -ge 0) {
    throw 'Expected signature appears more than once; refusing an ambiguous replacement.'
}
if (-not $source.Contains('rows.map(values).map(r=>')) {
    throw 'Expected BULK168 grid mapping not found; refusing to patch a different implementation.'
}

$updated = $source.Substring(0, $position) + $after + $source.Substring($position + $before.Length)
$backup = Join-Path ([System.IO.Path]::GetTempPath()) ('SourceIndia-BULK168-pre-type-fix-' + [Guid]::NewGuid().ToString('N') + '.ts')

try {
    # Save the original bytes outside the repository for recovery if needed.
    [System.IO.File]::WriteAllBytes($backup, $originalBytes)
    [System.IO.File]::WriteAllBytes($target, [System.Text.Encoding]::UTF8.GetBytes($updated))
    $verified = [System.IO.File]::ReadAllText($target)
    if (-not $verified.Contains($after) -or $verified.Contains($before)) {
        throw 'Post-write validation failed.'
    }
    Write-Host 'PASS: BULK168 RowDataPacket return type fixed (one signature only).' -ForegroundColor Green
    Write-Host ('Backup saved outside repository: ' + $backup)
    Write-Host 'No SQL, database schema, route handlers, or runtime response logic changed.'
    Write-Host 'Run: node --test scripts/bulk168-buyers.test.mjs'
    Write-Host 'Run: node --test scripts/bulk170-sellers.test.mjs'
    Write-Host 'Run: npm run build'
}
catch {
    [System.IO.File]::WriteAllBytes($target, $originalBytes)
    throw
}
