# BULK197 — STRICTLY READ-ONLY route gap diagnosis.
# Generates 2 scripts and writes a JSON report; does NOT alter previously converted modules, React, DB or schema.
param([string]$Project='E:\nextjs\sourceindia-next-new')
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=(Resolve-Path -LiteralPath $Project -ErrorAction Stop).Path
if(-not (Test-Path -LiteralPath (Join-Path $root '.git') -PathType Container)){throw 'BULK197 project root is not Git repository.'}
if(-not (Test-Path -LiteralPath (Join-Path $root 'scripts/bulk196-inventory.mjs') -PathType Leaf)){throw 'BULK197 requires BULK196 audit script.'}
if(-not (Test-Path -LiteralPath (Join-Path $root 'migration/phase57-express-endpoints.csv') -PathType Leaf)){throw 'BULK197 requires original Express 516-route inventory.'}
$files=@(
  @{Path='scripts/bulk197-alias-resolution.mjs';Sha='A511A173A9760218DC24BF29BAEEC1BA9A99B059ED9DB5B96B977266A5037F10';Data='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'},
  @{Path='scripts/bulk197-alias-resolution.test.mjs';Sha='65AB21884A32916BBDDF9F2B1A1AE1DC2CACAA0F8B3B44108140FFB06FFC5C44';Data='H4sIAAAAAAAC/4VVTXPbNhC9+1fgRnLMUJNp3TbVyDOqK6fKOLZiqYeeMBCxpBCDAAOAslSP/3sXAiVRH3Zv0uLtx3u73BVVrY0jDqwjhdEViZTm8Lv/H/UvRHhl1oI5eA+WnnVG5B3giwHGb4WE6VrlKayEddb/fO36Frbj8F0LdfBaM7fovE8eH76Mbmbpw9+z2/HdKP08nExT1nDhtl5Zb97Ip4+ffv3ApGD2gwGrZeOEVln13afKtUJyaG6kG2xc46R/4RnGkTaiFIpJcvXxF4SUWLBh3tcSpjjJG2NAOYLWJneNQWCuG+Xw1QDxgcEsgUdpnAyuXy5aoTL40TAZh4zZnFmQQkEGqxpNlh6kSTExVvO+p0LsEmgFbqE59VGwqMsTlKYHwBNAbfRqTbWhQuW6qiU4uDxTpBS5cFjlsxEOqNtGbSt93WkHK5Y7ckVGgRcJWXu+gcQxUwLKtAQjCgE89GqntlBLZKDN+rxyvsmZBFW6RXqV9A/eFDyTKbiAqVgdrwbXq6xlHJHocpX5CpIks+Jf8O7nxS2E4kKVtpOnw+12+I3kzEGJNZJGcTA21wZ4zwvnaVdhDFpGDgJByyrY6WF048C8OxvbkSjYDxoiUh+CBtcUpw7eqt/qxuRA2ZIJyeYSMh/j0G9Ph0k0b8oMvSSe36a/bdcs4TgNucNOPQs0NI5o7J2HoEi7xtkdm/BRYc7BsZ6F8MniYnBdZE9oHAwGXk56M5yNPj88/kOHd+PhNDpqK0baduJnT7nQJm5zEF34RMnLoUO2I9UOaFaggrwl/3/YQHsDTknnHUeoEtZ60tFl0cKS/mtHzFpuFkEF1RzHYiHq0GmyYJZYqJnxOksoWb4mwlIO/kMjQZbNVuGiKNCzHRlM1UhmCChe4zJ0RxKHbGdUVvxQ46+jr3+MHqd/jSd0cje8n9I/x9PZ+P5mtpdaP8Uh3MlQBfN+RYU5ivYcJ5Ip++jNNsOt+tZU7h1o7T3odnJo4E/na7rT5N35PopEtzpR1pQV+C8FF8zUMdfY03k3sLkeJSjw3eC4cLCtZdi5vfAaNrzShNU1fs68kWBJjgfM4+drsrkUx18vKri/anF7lJKkv70x9eDL9OEeN5CxEHeP4RabRo0rfouSM7TrczvpBLPZutSvONwVTkhJ23lNdzvlDUAnJQeoR7uQUlTChXO0zfxTK+d/OAGrXh8IAAA='}
)
$created=New-Object 'System.Collections.Generic.List[string]'
try {
 $toWrite=New-Object 'System.Collections.Generic.List[object]'
 foreach($f in $files){
  $compressed=[Convert]::FromBase64String($f.Data)
  $mem=New-Object System.IO.MemoryStream(,$compressed)
  $gzip=New-Object System.IO.Compression.GZipStream($mem,[System.IO.Compression.CompressionMode]::Decompress)
  $buf=New-Object System.IO.MemoryStream
  try{$gzip.CopyTo($buf);$bytes=$buf.ToArray()}finally{$gzip.Dispose();$mem.Dispose();$buf.Dispose()}
  $sha=[Security.Cryptography.SHA256]::Create()
  try{$hash=[BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-','')}finally{$sha.Dispose()}
  if($hash -ne $f.Sha){throw ('BULK197 checksum failed for '+$f.Path)}
  $dst=Join-Path $root $f.Path
  if([IO.File]::Exists($dst)){
   $actual=[IO.File]::ReadAllBytes($dst)
   $sha2=[Security.Cryptography.SHA256]::Create()
   try{$hash2=[BitConverter]::ToString($sha2.ComputeHash($actual)).Replace('-','')}finally{$sha2.Dispose()}
   if($hash2 -ne $f.Sha){throw ('BULK197 existing file differs; refusing overwrite: '+$f.Path)}
   Write-Host ('BULK197 verified existing '+$f.Path)
   continue
  }
  $toWrite.Add(@{Path=$dst;Bytes=[byte[]]$bytes})
 }
 foreach($item in $toWrite){
  $folder=[IO.Path]::GetDirectoryName($item.Path)
  [void][IO.Directory]::CreateDirectory($folder)
  if([IO.File]::Exists($item.Path)){throw ('BULK197 collision: '+$item.Path)}
  [IO.File]::WriteAllBytes($item.Path,[byte[]]$item.Bytes)
  $created.Add($item.Path)
 }
 Push-Location -LiteralPath $root
 try {
  & node 'scripts/bulk196-inventory.mjs'
  if($LASTEXITCODE -ne 0){throw 'BULK196 inventory scan failed'}
  & node 'scripts/bulk197-alias-resolution.mjs'
  if($LASTEXITCODE -ne 0){throw 'BULK197 alias resolution failed'}
 } finally {Pop-Location}
 Write-Host 'BULK197 read-only audit installed and completed. No converted APIs touched.' -ForegroundColor Green
 Write-Host 'Run: node --test scripts/bulk197-alias-resolution.test.mjs'
 Write-Host 'Report: migration/reports/bulk197-alias-resolution.json'
} catch {
 foreach($p in $created){if([IO.File]::Exists($p)){[IO.File]::Delete($p)}}
 throw
}
