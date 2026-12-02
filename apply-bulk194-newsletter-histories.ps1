# BULK194. Newsletter Histories: 2 genuinely unconverted GET operations.
# Only new native route/helper/test files; no ZIP, no DB write or legacy-folder dependency.
# Existing GET route collisions are preserved, never overwritten or silently marked as parity verified.
param([string]$Project='E:\nextjs\sourceindia-next-new')
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=(Resolve-Path -LiteralPath $Project -ErrorAction Stop).Path
if(!(Test-Path -LiteralPath (Join-Path $root '.git') -PathType Container)){throw 'BULK194: Not a Git repository root.'}
foreach($required in @('src/lib/localAccountDatabase.ts','src/lib/localAdminFaqAuth.ts')){
  if(!(Test-Path -LiteralPath (Join-Path $root $required) -PathType Leaf)){throw ('BULK194 missing prerequisite: '+$required)}
}
$files=@(
  @{Path='src/lib/localBulk194NewsletterHistories.ts';Sha='9f6b47228e789909d29f35f1a3e066a2c41fbc2b8e612673015cb96e79c4009f';Data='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'},
  @{Path='src/app/v2/api/newsletter_histories/count/route.ts';Sha='02c8b0e6da0b744d7eb924761c6d61f05eaf64460e63532ff9551a8ce90496b5';Data='H4sIAAAAAAAC/3WOsQrCQBBEe79iu5gqCDYaBFFEqxTiD8S4gdPLbrK3pwkh/+6phQGxHWbePFPVLAra1Qg9ZNjqERuPTmGAUriCiEKWOJQ7SpROzKffA+HDWVRFORinLAbdlj19d+vEmnNiucjtxtvbbDHPfieBiO2bWDCFUwkEUyGswi9f8Doq5K6jAkpPhRom2O9OU8FmOXaOg5egeqG/eq9NnMIweQJKdy3p+QAAAA=='},
  @{Path='src/app/v2/api/newsletter_histories/server-side/route.ts';Sha='3d68318877568464365e494c5905776b5990e9c0a2a21711adba9d13506708fb';Data='H4sIAAAAAAAC/32OwQqCQBRF937F25krCdqUBBFErVxkP2D6hKnxjb55U4r4700GIQRtL+fee1TdGBaQvkEYIMVOztg6tAIjVGxqCMlnsUV+IIdJoD78AIRPq1EE+aSsGFZoswnKVInf8i7W6hprU+R67/R9uV6lvz0/i900Wxjyz+xIVI2w9eemxNsMyG1PBVSOClGG4Hi4LBjbzVw88nKM4pj+O76LUQJj8AKnRifyAwEAAA=='},
  @{Path='scripts/bulk194-newsletter-histories.test.mjs';Sha='e258bcd5fc7bc8ab815b10364a834c701ae5a91d045a15f43bd2a474407c8fb6';Data='H4sIAAAAAAAC/6VWbVPjNhD+zq/YD52JMxeSu77MtNDABOKUFIhT28zNDWY8wlYSgSIZSQ6XAv+9KztvviRcO/2QsWTvPrv7rPZR2DSTysALGKoNvMFIySnUhEzpkX1TOz5gpQXRmuJj43v5pqWNYsmG4QsoStIe4zSYi6QKOdKbdg+Sier3jJgJWiRSYDIWBtqQQfukAulYPydTMqFaN5Pn1Kk3snoDarkZ/VqrL905u0dv6+jUtEpauG9xmRB+lvPHT7/9PKDPmlNjqLpg2kjFqG4avfZPZC5MBYFkWWv2Iz5YS6yc48nSu1V4tJTMDa0gIU0zqv4TVOlyqFlKK4CtFniKjZkgHNyvmUIGQAuS6Yk0gB5sxGgKSKuWuUooEykjh/e24J9+AaTsgSbYSpVM2IweWTSxzYJv4+nmg4Y/3BDKquDwBMbU7ODs3H7+d0gbRS3wOpzvgAwKuwDNLO6uPiGiIfecDsiUtm3gmJMqg8eATPC0vcXuPGZp88Cebad2L80E5JJPm2PBNWg2FsTkyC5yRWGK3aJpreHU2ycvB4tJaE6JSSZOwU6jRb8uhsQe+VEuEsOksIiR06ofV11KGr7nszuO2NOAyFH0Kaqj385Q4j2S176rmKmkeiDN9Tr0h2+ydk6PysTrp6vUnaEXhK/Dm/C16165ofs67ITnFwXwG/5Kzld0Fw1swPCyAUSkcIMBNE4INhKx9IRluwnHMS7r2Wr5t8WvLLf6v01vYXvl9kL40+sPIC+SycHDZdS0O/Rqi9VyD4ANdlVmVdqsyx7hwC0kpTiYuih6ShiHESdjvSp2JJVTykZhB3IEtzXC+VGtUbPmARVmub4Rmzsvo2K5xuaV27v6Ik35aHNsMpHwPKXaKdDrjfKxsxqmYwvV/rST2OXXj3u4oPZrPGP0OS7K3gOzZfaxytumZqTEkIK2jNgjVJw5pMoogvfPu/wVbRMoFkhP2UIda8o5VfjCSEO4TxOpUmwDdopjA2m6fpOgbhuaxsRY9yxdbv4Ht57fdX04+wLRD9ELhqEqeoOr/nU/hOgUvF4vcO2qygVJp6js90hTStT8CO8VrS0HUsGEjSeAZ0HJbL68b4x8pOKdISK5meDg/E3TjgXukacdSrBhH3g3/rnbH3T7nXjgfg5wxEPXjy/6Qej5X2Lf7XTj0Lt0B3v8DcMo44CMqPuUE77HqsgFlrmVTcascoYtqdIR/HWFpdrLDGaE5yjWBTXFCdFWo/DMCGNvRJxlnCD5zFEB9gl5Efzzheu7UBnjdtmFHcbn3uC8g2KNCjGyZwv/gUCtYQWD221Ux4ZeurDX3+bYK7QgurXrs3l0t8c0aj7lVM1/9+VzF4dgSJJHaqLbu5O9ol249QeB64fQH4Te682w2wndSH/YqZ0LxYae711XWWYCyWWVmbMEr3UV+l2Y4Cv+LrP9LZite7FityWl35NbYHrrnPwDoz0tN90KAAA='}
)
$create=New-Object 'System.Collections.Generic.List[object]'
$preserved=New-Object 'System.Collections.Generic.List[string]'
# Fully verify every payload and target before any file is written.
foreach($f in $files){
  $dest=Join-Path $root $f.Path
  $compressed=[Convert]::FromBase64String($f.Data)
  $source=New-Object System.IO.MemoryStream(,$compressed)
  $unzipped=New-Object System.IO.Compression.GzipStream($source,[System.IO.Compression.CompressionMode]::Decompress)
  $out=New-Object System.IO.MemoryStream
  try{$unzipped.CopyTo($out);$f.Bytes=$out.ToArray()}finally{$unzipped.Dispose();$source.Dispose();$out.Dispose()}
  $shaProvider=[System.Security.Cryptography.SHA256]::Create()
  try{$sha=[System.BitConverter]::ToString($shaProvider.ComputeHash($f.Bytes)).Replace('-','').ToLowerInvariant()}finally{$shaProvider.Dispose()}
  if($sha -ne $f.Sha){throw ('BULK194 embedded checksum mismatch: '+$f.Path)}
  if(Test-Path -LiteralPath $dest -PathType Leaf){
    $present=[System.IO.File]::ReadAllBytes($dest)
    $shaProvider=[System.Security.Cryptography.SHA256]::Create()
    try{$currentSha=[System.BitConverter]::ToString($shaProvider.ComputeHash($present)).Replace('-','').ToLowerInvariant()}finally{$shaProvider.Dispose()}
    if($currentSha -eq $f.Sha){$preserved.Add($f.Path);continue}
    if($f.Path -like 'src/app/v2/api/newsletter_histories/*/route.ts'){
      $existingText=[System.Text.Encoding]::UTF8.GetString($present)
      if($existingText -match 'export\s+(?:(?:async\s+)?function\s+GET\s*\(|const\s+GET\s*=)'){
        Write-Warning ('BULK194 existing GET preserved; parity NOT verified: '+$f.Path)
        $preserved.Add($f.Path)
        continue
      }
    }
    throw ('BULK194 incompatible existing file, no changes made: '+$f.Path)
  }
  if(Test-Path -LiteralPath $dest -PathType Container){throw ('BULK194 destination is a directory: '+$f.Path)}
  $create.Add($f)
}
$created=New-Object 'System.Collections.Generic.List[string]'
try{
  foreach($f in $create){
    $dest=Join-Path $root $f.Path
    $parent=Split-Path -Parent $dest
    if(!(Test-Path -LiteralPath $parent -PathType Container)){New-Item -ItemType Directory -Path $parent -Force | Out-Null}
    [System.IO.File]::WriteAllBytes($dest,$f.Bytes)
    $created.Add($dest)
  }
  Write-Host ('BULK194 installed '+$created.Count+' files; preserved '+$preserved.Count+' existing files.') -ForegroundColor Green
  Write-Host '2 original GET operations: /newsletter_histories/count, /newsletter_histories/server-side'
  Write-Host 'Run: node --test scripts/bulk194-newsletter-histories.test.mjs; npm run build'
  Write-Host 'WARNING: authenticated DB response parity and full project build are pending.'
}catch{
  foreach($path in $created){if(Test-Path -LiteralPath $path -PathType Leaf){Remove-Item -LiteralPath $path -Force}}
  throw
}
