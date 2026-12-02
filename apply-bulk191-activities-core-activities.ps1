# BULK191: Activities delete_status + Core Activities (10 verified Express method-paths).
param([string]$Project=(Get-Location).Path)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=(Resolve-Path -LiteralPath $Project -ErrorAction Stop).Path
Set-Location -LiteralPath $root
if(-not(Test-Path -LiteralPath '.git' -PathType Container)){throw 'Run from Next.js repository root'}
$required=@("src/lib/localAccountDatabase.ts","src/lib/adminSession.ts","src/app/v2/api/core_activities/server-side/route.ts")
foreach($p in $required){if(-not(Test-Path -LiteralPath $p -PathType Leaf)){throw ("BULK191 required target missing: "+$p)}}
$payloads=@(
 @{Path='src/app/v2/api/activities/[id]/delete_status/route.ts';Sha='4797555B0F6913E9D2C499551FB4B251DE258E27828AF88B6925DE6112ECE12A';Data='H4sIAAAAAAAC/23OPU8DMQwG4L2/wlvuJNRTR66A6MfAhCqExBxybjHknNZxSqtT/jspRzc2W7be58XTPoiCCxwVJLFSj/eGQ4ef0cwn1P+eh71V97FwSkfS8xo9KmbYSujBPDae3hsfnPXL5L9mt7NVELz+vgkpXpJwhGw8s4Nt4nIPDJvF6+qpEjy0L3hIGPWmUGL7mNu/od0UhSLeDdS1UYV4lx9yPQhqEoZ/il3iigNj98ownrSJKEcUU0+fy3a1KvttSWGE6il19TxPfgCL2Ot5EgEAAA=='},
 @{Path='src/app/v2/api/core_activities/delete-selected/route.ts';Sha='3E51CA290438A469BC8DD96F249705B4C08F0157865E134EFCD26140BFB652DC';Data='H4sIAAAAAAAC/2WOPQvCMBRF9/6KbGkXS0ctgl/dxEEFZ01vIZom9uVFWkr/u63i5HLhcR7nXrRPRyyUs54FBcu6xlJaV+LuZR7p+oP7EgaM05iKUW4dYRAVuVrIVWr0LTVOXc0mmEc2zya6VqxfmrsLacYkwrfn6jurRBXsyJ0Vu2JfnIuY0CyOaAI8Jz2BA1nx3zi9jQLx3RRLi5ZTD3qBZDI7jNfPkQ/RG6MuYo/YAAAA'},
 @{Path='src/app/v2/api/core_activities/[id]/status/route.ts';Sha='677E2775396D17A8F449A76201B05E22746273BAD0E008EF9FD99030E38E2966';Data='H4sIAAAAAAAC/z2Oy27CMBBF93yFd04kRMSS0FalbFghhJC6dp2hnTYZw8yYhyL/e52m7W5GR/fcC7dTYDU+kKjhSIodPFoKDXyKXU6w+8H9yan/WAeGZI4cOmOfqxbfqjZ4177E9mu+mA905RUvqPdXRoUhD6PeyZ28OUbKPJDZrQ7rTcFwrvdwjiA6zQXsOkn171HvcgsKPPTY1KKM9J6eUtkzaGQy/3MGSbabcWdhCW5aCfAF2Jazbf7+Ggp3dahm1JczbKZW1GkUWy7T5BulezS1BwEAAA=='},
 @{Path='src/app/v2/api/core_activities/[id]/delete_status/route.ts';Sha='6CCBF674AF74B1D665FE542146A5E53922470609D77891A1D1A93875361306DE';Data='H4sIAAAAAAAC/z2OQU/DMAyF7/sVvqWVplU70gFi7MIJTQiJIwqpNwypsznO2FTlv5NS4Gbr0/vew/MhiIILHBUksVKPN4ZDhx/RrGbU/+DhYNW9b4Jghp2EHsxd4+mt8cFZf5/85/JqOdK1UzqRXl6EFMc8TnobL+xgl7jwwLBdP28eKsFj+4THhFHnpUBsH3P7e7Tb0kIRrwfq2qhCvM+3uR4ENQnD/5xRUuww7awM41mbiHJCMfXisXx/DZX9sqQw6esFdXND8bVDj4qmXuXZN5zIIo4KAQAA'},
 @{Path='src/lib/localBulk191CoreActivityWrites.ts';Sha='72528A286FDC90F001FB6B9743CDF831CC50F31D4653ABBFFE763FE4B4815AC2';Data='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'},
 @{Path='scripts/bulk191-activities-core-activities.test.mjs';Sha='C86C72E9CE2815E3D40AAFC85FE2F34F80C93FA755F3CAF6C81DD92B8A7E92E4';Data='H4sIAAAAAAAC/7VXXU/jOBR951dYvCQRgUxXWmkG1BkFmt1BU1qGlpmHtorcxG0tHDvEDtAF/vte2y1JC4WyYl8ax76f5x7fm9IsF4VCikiFJoXIkMNFSg71u3O0Q+0plpIUK+d2J5CqoElN8L4gOP2LMtKb88Qnd1QqqZePdd2JBIVEcPCoxZt582tdzc19p1STz463lBK5bA4GuzhR9IYqSuSuj3bPw/7Jd70IDmkapIQRRWKpsCrNcZmnWJHQqsxb5rhnT0c+GuwmoiDxmsVur28M6p8EQlLkBKSWNjbq/R1ValOiQsZqalrmLUWA8oYU+5KmZJONnhHpaYlN1lpRO+pHxqBFY1/CI1Ek1Xt2q7fYeVdegO8irLra8fw03Qzl5YqqLcZWTmtZLJRt5Fspr3JinQx1E29RYRty1e2tEmy0ZC4TCVYUls37HeRUPpBxgJ5bdw4dWSQBzvPg5g940KBSCgY0Ha2KB4UoFTlQ0vHB/loiSBMaBc9Nrsm9bgRY8DE2aix/21xN+HXTli9onfJve1hT2CIBKNbbZk2NXq/K5cfZWmb/UaFVrNxExxeNbkXGrRn/oosNtN95PNrRs8p1ji/bPxpfGghoQyeUpCi6ywsiJTKyiPIbwpUo5miGJYw7jkpOr0uCMqJmIg1yrGZI0ikH+6Dm+K7X/Hpvx9wBuS4xc2EMHTDCp2rmNz55RytnnNyiHlFGJsO56w6mfubnIzAy3XOQs5eZ39zzDiT9hxgDj94ydnBKb8gi0gnMQYkSAYkgzJiJ1QaJyJ2essvgJqJwbZsZTEE1962Ur1MZITHRc9O7txLaaPOpG1l5G5fRscFpvWVa4sqtxrer1T3f/C4FMqySmasH9+JUQ3BBpgC767jfDiclT7SzBxOANxzKvcrbcDh2PECggkAUdEo5Zkh3VRSuXr0Z5ikjBdSSZJjq0iWwNYUiY4WkKIuEIGBGoZ4hk2scBts3r3feof/Uxkbe/XMMc88PdH3YccmuGo3P5+WY0eQCjmTwEuZaHqAJVkC8LSgQ6Akt+ChjJAPao3pc85gCbjzVH18MlTkTOI1phqcA9hWZLyC08CXwvdY0/kymjI5rQX5p1Cfgb+1b6vy8owp/Ja6AvqYG6zEAenXndicRWY45HPOJgNcKSnihMrZdwMgxUcBTU09rjryKtzroA8oTVqZEuiYCz7ePozWsJJpgylDChAQyQYF0pczUZuhnuEDpuqRASYkzgixLUc5KiXCaUf6/odXptqI46vyCHBedLf59cdqPerAZHrejVu3gZxi3juPw5AfsweI7jH276oRnEax0SKGOtgf9EK4kbPUgm/1FNjpDYj7GTabbg7mQSgWRHaHODDm1vB8Mx39+agzHD/1uq/vQ6fbj07PzdnQWdfpRK3ihCgTKrS+xKjCX2PQNA7645STd10VG0GbhUFH+1Jw/HvQxATz6VQwaO8HYGCdXlpsZVfrSUzC8b4DlgKMLK5OH/gfjrtbl8rzdDVvxRbfbfxdH/wUCc5r8lw0AAA=='}
)
$patches=@(
 @{Path='src/app/v2/api/core_activities/route.ts';Methods='POST';Sha='7BEDAE9F44611FD59246EA50C1D35B3F623C1CC1160A840F247FB370463D624D';Data='H4sIAAAAAAAC/0WOSw8BQRCE7/sr+rbrYuKIi0fEgSAecR6j0bE7s9vTw4r473aIuFWlqvJVohSMdvNZp9vpgS5LtEcoyHuyZyiCaCFnAevSsXi4k1xcEDAXbc+xgTV5iWI62bYTKmINnoZRC44d4wtO7ApIByqng8qd0fko5NcGFtOhEbqRPPZMgj7tJ18OaP+wBk7Bmg99tdxsM8aqt8YqoJfWk1ECW/hzYtzM4PsgSy3WojzyDTlttReN+237r+QN09qMSvMAAAA='},
 @{Path='src/app/v2/api/core_activities/[id]/route.ts';Methods='PUT,DELETE';Sha='19E94446A449DB8A1CF403FCBE78A11636FE807A8CA2070DFE49E9A46973BD19';Data='H4sIAAAAAAAC/62PQU+DQBCF7/yKuQGJgfQoNUarxIONaQyN5xWm7UTY3c7OtjSE/y6I2h/Q3t5kXt73XpCmsFgvX2e3swyUtagraMg50ltovCghowFba1gcHEl2xguUO6W3owNbcjKKl7xIAmpGG3TeVkrwyTD2sGHTQPiQ1vSZ1qZU9cLXXwNs/D6WQgeS0weToAvnwcQB5U66hI3X5Q99tS4ixn32jnuPTm46q1g1rs9+RbYaGOTwrqMqc8JDn/6+jztG8azh3GZMGcJh6hmFGltJHfIBOYyTt+H6Q0TqqEhgyo8TquJ5/z+vwhqvOO85X+ZFfsnCc6ELF34DZz68rw0CAAA='}
)
function Inflate([string]$packed,[string]$wanted){
 $raw=[Convert]::FromBase64String($packed)
 $mem=[System.IO.MemoryStream]::new([byte[]]$raw)
 $gz=[System.IO.Compression.GzipStream]::new($mem,[System.IO.Compression.CompressionMode]::Decompress)
 $out=[System.IO.MemoryStream]::new()
 try{$gz.CopyTo($out);$bytes=[byte[]]$out.ToArray()}finally{$gz.Dispose();$mem.Dispose();$out.Dispose()}
 $h=[System.Security.Cryptography.SHA256]::Create()
 try{$actual=([BitConverter]::ToString($h.ComputeHash($bytes))).Replace('-','')}finally{$h.Dispose()}
 if($actual -ne $wanted){throw 'BULK191 embedded payload checksum mismatch'}
 return ,$bytes
}
$changes=New-Object System.Collections.ArrayList
foreach($file in $payloads){
 if(Test-Path -LiteralPath $file.Path){throw ('BULK191 refuses existing target: '+$file.Path)}
 $bytes=Inflate $file.Data $file.Sha
 [void]$changes.Add(@{Path=$file.Path;Old=$null;New=$bytes})
}
$utf8=[System.Text.UTF8Encoding]::new($false)
foreach($file in $patches){
 if(-not(Test-Path -LiteralPath $file.Path -PathType Leaf)){throw ('BULK191 existing GET route missing: '+$file.Path)}
 $old=[System.IO.File]::ReadAllBytes((Join-Path $root $file.Path))
 $source=$utf8.GetString($old)
 if($source -notmatch 'export\s+(?:async\s+)?(?:function|const)\s+GET\b'){throw ('BULK191 missing native GET: '+$file.Path)}
 if($source.Contains('localBulk191CoreActivityWrites')){throw ('BULK191 already installed: '+$file.Path)}
 foreach($method in $file.Methods.Split(',')){if($source -match ('export\s+(?:async\s+)?(?:function|const)\s+'+$method+'\b')){throw ('BULK191 method collision: '+$file.Path+' '+$method)}}
 $extra=Inflate $file.Data $file.Sha
 $combined=New-Object byte[] ($old.Length+$extra.Length)
 [Array]::Copy($old,0,$combined,0,$old.Length)
 [Array]::Copy($extra,0,$combined,$old.Length,$extra.Length)
 [void]$changes.Add(@{Path=$file.Path;Old=$old;New=$combined})
}
$created=New-Object System.Collections.ArrayList
$updated=New-Object System.Collections.ArrayList
try{foreach($file in $changes){
 $target=Join-Path $root $file.Path
 if($null -eq $file.Old){
  if(Test-Path -LiteralPath $target){throw ('BULK191 target collision: '+$file.Path)}
  [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($target))
  [void]$created.Add($target)
  [System.IO.File]::WriteAllBytes($target,[byte[]]$file.New)
 }else{
  $current=[System.IO.File]::ReadAllBytes($target)
  $h=[System.Security.Cryptography.SHA256]::Create()
  try{$before=([BitConverter]::ToString($h.ComputeHash($current))).Replace('-','');$expected=([BitConverter]::ToString($h.ComputeHash([byte[]]$file.Old))).Replace('-','')}finally{$h.Dispose()}
  if($before -ne $expected){throw ('BULK191 concurrent file modification: '+$file.Path)}
  [void]$updated.Add(@{Path=$target;Old=$file.Old})
  [System.IO.File]::WriteAllBytes($target,[byte[]]$file.New)
 }
}
Write-Host 'BULK191 installed: 10 method-route operations, one helper, one contract test.'
Write-Host 'Existing Core Activities GET routes untouched. No DB commands executed by installer.'
Write-Host 'Next: node --test scripts/bulk191-activities-core-activities.test.mjs ; npm run build'
}catch{
 foreach($file in $updated){try{[System.IO.File]::WriteAllBytes($file.Path,[byte[]]$file.Old)}catch{Write-Warning ('BULK191 rollback failed: '+$file.Path)}}
 foreach($file in $created){try{if([System.IO.File]::Exists($file)){[System.IO.File]::Delete($file)}}catch{Write-Warning ('BULK191 cleanup failed: '+$file)}}
 throw
}
