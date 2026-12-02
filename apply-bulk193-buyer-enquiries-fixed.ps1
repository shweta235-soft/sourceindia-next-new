param([string]$Project='E:\nextjs\sourceindia-next-new')
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=(Resolve-Path -LiteralPath $Project -ErrorAction Stop).Path
if(!(Test-Path -LiteralPath (Join-Path $root 'src\lib\localAccountDatabase.ts') -PathType Leaf)){throw 'BULK193: Not the expected Next.js project root.'}
$files=@(
  @{Path='src/lib/localBulk193BuyerEnquiries.ts';Sha='e67aa034cb199d54a30c9f733031cbdf4dfe312401ae625b7648af05e6fb044d';Data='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'}
  @{Path='src/app/v2/api/buyerenquiry/admin-list/route.ts';Sha='8ccc0cb2e48017035605952d5d21cca56f91502600abc2f19bfcff028c269a27';Data='H4sIAAAAAAAC/12OQQrCMBBF9z1FdrEgFHGlRRChuBEX4gXadAqjyaSdJNJQenerLlrc/v94PDStZS98bEEMV+j9DboAzo+iYWuEpGnKHPALWOYJ/uihChG4oC4gxwvO9DHTWGXaqlKfgn5udtvTTCK4SQH9V6EsOS84kEcDB0m2hsfiLl0kJZpAyqMlcS7uK4ZuvwhMBwYfmMR/ywdcy7I2SDLNx+QNGBgVyuIAAAA='}
  @{Path='src/app/v2/api/buyerenquiry/admin/route.ts';Sha='8ccc0cb2e48017035605952d5d21cca56f91502600abc2f19bfcff028c269a27';Data='H4sIAAAAAAAC/12OQQrCMBBF9z1FdrEgFHGlRRChuBEX4gXadAqjyaSdJNJQenerLlrc/v94PDStZS98bEEMV+j9DboAzo+iYWuEpGnKHPALWOYJ/uihChG4oC4gxwvO9DHTWGXaqlKfgn5udtvTTCK4SQH9V6EsOS84kEcDB0m2hsfiLl0kJZpAyqMlcS7uK4ZuvwhMBwYfmMR/ywdcy7I2SDLNx+QNGBgVyuIAAAA='}
  @{Path='src/app/v2/api/buyerenquiry/user/route.ts';Sha='03313463413247cd7c66cd2ebb9c3af1dddbb10f4cd8195375b8745a19562118';Data='H4sIAAAAAAAC/12OwQqCQBRF937F7CYhkGhVEoQgbaJF9AM6PeGVvtE3b8JB/PesFkrbew+Hg01rWZSEFtRwgV6u0HlwMqqKbaM0TVPigF/AOo3wRw+lD8A5dR45nHGmj0mNZVJbU9SZr5+b3TabSQQ3KaD/KowlJ4o9CTZw0GTv8FjchQtkVOXJCFpSp/y2Yuj2i8B4YBDPpP5bPuBa+6lZx+kYvQGkQ8C/4QAAAA=='}
  @{Path='src/app/v2/api/admin/open-enquiries/[id]/route.ts';Sha='28fb8baa55b1d7189d182d54741909f13460bbb8f4a5f079364d58f5c9fa4a2d';Data='H4sIAAAAAAAC/22OwUrDQBCG73mKuaWBYhBPpipSLN5qEV9gTaZldHc2mZ1tG5Z9d6NR6MHb8M//f3zkei8KOvYIaYtnfcUhYtAMe/EOSp6iOqAcUcpVQXM7mc4Rv/TIGx4iyfiEasj+bR5rS++19a2x62g/r29v1nFEmbuEYQLh+QfUeg4KElnJ4X3JvsOPi7cJI7ewj9wqeYbnzdtCcGguNJepN2JcyM3v0ewmBQp4l6hrggrxIT/kKhUgqFEY/lf/5i4X5mRIYQZVV9RVqyIXX8K6Cn0iAQAA'}
  @{Path='scripts/bulk193-buyer-enquiries.test.mjs';Sha='8f9845ccc5ffec19e60613c7b69291a42ee5b261464583f4871e3a241b2d4ff7';Data='H4sIAAAAAAAC/61UXW/aMBR936/wnpKsKVk3TdqG6ERLOqG1UAF9AhSZ5AYsHDu1HQoq/e+7ToDCyrRN6wsJvh8+59x7wrJcKkMMaENSJTPiCJnAV/vfqbMqSLUGdRCuTgJtFIuf81K9n5Nqp/4mlgIbK6BJI2+cp7pmX68Yh/5KxG7uO4VJPzveLlFK03C0igOa58HiAz5YsGsDyxxiA0ljOHQmxQoUiPuCqVVAk4yJU860CZQsDNSMdvwqJaxSrjHmjP1jdf9WUiDxP1ZUfWUO4rSqY6CDIUvG+5VlUhdzNtUtMJRxZzyuv7Hquw7lnKSyUMibxoaEy1yB1qRsQXJqZpogGiKoYQsg38OB47te4/wxlcqtBBvmfirGRKY76bzHKqIbdhCu1fsk9+rVPGsZNfHM1X6A6dXgcUokLURsmBT2isCrPz15W4RCkgfFEE0GZiYTTaQin96f4bx1jtfABtCmeyJBd6S5KS8pry8nzdkk4DKm/KLg87MvHy+eFUXZrFaeH2DXdbvTD3sD0u4Muuu721ZzEJJ1K7wO8XnV695YaDtkpbjl3uGPbQWaaMipoohWSHE6LVBLOuFAYgUJCMMo38A9UOhvIb6QsN+9612G7U6r3YyarZt2J+qFzVbUvG1Hg+6PsBO8LDEMQU/7NIXwvqD8SEZJq8m5fIBkhBrej7wD2nY7yWZVCStpGXzRpOSkKBOQECYSwLWzUb6qHKuBqnj2qvwno5pFE7GkMfpGuj2CBwpiBovt4RF+tmKfnm+Hh8wgefsL01yxjCLJOawqG0jFpkxQToydqv4vLs8OWlrzHH4CEDy615o7sieKHTmx/i5yLmkSIcwp2Iyxt2Er566uMRHzIgHtLr19WsLKg+Pg6Fb0uNYPUlW+QsILu7xGzkHo1xjVgR/txqKXLgcjfVKMaqN3AfttIt7Goy24tYIMsgkOtUS2xuJtaDOwnzjeMzhjBgAA'}

)
# Preflight all payloads before any mutations. Preserve existing GETs; reject modified or incompatible dependencies.
$toCreate=New-Object 'System.Collections.Generic.List[object]'
$reused=New-Object 'System.Collections.Generic.List[string]'
foreach($f in $files){
  $dest=Join-Path $root $f.Path
  $compressed=[Convert]::FromBase64String($f.Data)
  $stream=New-Object System.IO.MemoryStream(,$compressed)
  $gzip=New-Object System.IO.Compression.GzipStream($stream,[System.IO.Compression.CompressionMode]::Decompress)
  $out=New-Object System.IO.MemoryStream
  try{$gzip.CopyTo($out);$f.Bytes=$out.ToArray()}finally{$gzip.Dispose();$stream.Dispose();$out.Dispose()}
  $hasher=[System.Security.Cryptography.SHA256]::Create()
  try{$hash=[System.BitConverter]::ToString($hasher.ComputeHash($f.Bytes)).Replace('-','').ToLowerInvariant()}finally{$hasher.Dispose()}
  if($hash -ne $f.Sha){throw ('BULK193 checksum mismatch: '+$f.Path)}
  if(Test-Path -LiteralPath $dest -PathType Leaf){
    $existing=[System.IO.File]::ReadAllBytes($dest)
    $existingHash=[System.BitConverter]::ToString(([System.Security.Cryptography.SHA256]::Create()).ComputeHash($existing)).Replace('-','').ToLowerInvariant()
    if($existingHash -eq $f.Sha){$reused.Add($f.Path);continue}
    if($f.Path -like 'src/app/v2/api/*/route.ts'){
      $content=[System.Text.Encoding]::UTF8.GetString($existing)
      if($content -match 'export\s+(?:async\s+)?function\s+GET\s*\('){
        Write-Warning ('BULK193 pre-existing GET preserved (behavior NOT parity-verified): '+$f.Path)
        $reused.Add($f.Path)
        continue
      }
    }
    throw ('BULK193 incompatible existing file; no files written: '+$f.Path)
  }
  $toCreate.Add($f)
}
$created=New-Object 'System.Collections.Generic.List[string]'
try{
  foreach($f in $toCreate){
    $dest=Join-Path $root $f.Path
    $parent=Split-Path -Parent $dest
    if(!(Test-Path -LiteralPath $parent)){New-Item -ItemType Directory -Path $parent -Force | Out-Null}
    [System.IO.File]::WriteAllBytes($dest,$f.Bytes)
    $created.Add($dest)
  }
  Write-Host ('BULK193 fixed: added '+$created.Count+' missing files; preserved '+$reused.Count+' existing files.') -ForegroundColor Green
  Write-Host 'Run: node --test scripts/bulk193-buyer-enquiries.test.mjs; npm run build'
  Write-Host 'NOTE: Existing GET routes were NOT overwritten or parity verified.'
}catch{
  foreach($dest in $created){if(Test-Path -LiteralPath $dest){Remove-Item -LiteralPath $dest -Force}}
  throw
}
