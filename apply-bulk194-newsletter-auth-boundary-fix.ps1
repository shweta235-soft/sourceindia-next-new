# SourceIndia BULK194 auth boundary hotfix for previously public Newsletter Histories GET routes.
# Only 2 route wrappers are patched; existing SQL handlers remain byte-for-byte unchanged.
# Windows PowerShell 5.1 compatible. No writes to database/schema/original React.
param([string]$Project='E:\nextjs\sourceindia-next-new')
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest

$root=(Resolve-Path -LiteralPath $Project -ErrorAction Stop).Path
if (-not (Test-Path -LiteralPath (Join-Path $root '.git') -PathType Container) -or
    -not (Test-Path -LiteralPath (Join-Path $root 'package.json') -PathType Leaf)) {
  throw 'BULK194 auth fix: expected Next.js repository root.'
}
foreach($required in @('src/lib/localAdminFaqAuth.ts','src/lib/localBulk146NewsletterHistories.ts')) {
  if(-not (Test-Path -LiteralPath (Join-Path $root $required) -PathType Leaf)) {
    throw ('BULK194 auth fix prerequisite missing: '+$required)
  }
}
$routes=@(
  @{Path='src/app/v2/api/newsletter_histories/count/route.ts';Before='B45F77B9C32861ECB895FA401E3C93ED520534F5C36EACC2B117B6458A8EB554';After='FB457A4B424CFCFCFB217D845A5BC5489D08D49EC52DD2FB9BD708D9409F0C92'}
  @{Path='src/app/v2/api/newsletter_histories/server-side/route.ts';Before='C0BDA62596D4B28B3E1084DF15C98F6AD48F32A37E86B1397B2B91051D4D9898';After='9A96781E56BAF19A383ED2594CCFDBCCE081F89425AF0EB414F2CFA8E2983D4C'}
 )
$payloads=@(
  @{Path='src/lib/localBulk194NewsletterReadAccess.ts';Sha='8EAC1EEF0CEAD68B3C4152B1EC81FAD410D1DC1404B55C9135051C17BDF9FF26';Data='H4sIAAAAAAAC/2VUy3LaQBC88xVzsgQFUuI8C0dxMJbLrqQgBSROTtQijWBjsSt2R9iE8O8ZPcDG5iLQdPfO9PQil5k2BI5Fs0bT0SrdOGcNWb3dAsmlVPOxSDBc5SKFHSRGL8FROsZuZDYZ6Uc4bTJkzgAfaISrHC094vmdX53xVF7ktNBG/sW4F/NBV2J1YHzxUznzUx2JdF/rMZrZDb/VgvAhS2UkCURRBIvWSq1AG8iMXAtCqCci3am+wQyF4QfpO2QgD+pBy2/gQ9lLkquICgWF9zZFIjTX0pI2mxGK+BKVxNg1uOo+Ha/ZhRHaTCuL8A9UnqawbQDIBNyXkxXsZhMMUm5UCeZRAHwfSgTMjL7nTiHS+k6iBW6WZ2BXNXwXtAj8alKhYsgt7yLdQKxhMJyAiCK9zITaVHKxNBgR+OtTX2TSb/GRZbfWg97BncoFaSFhy15YlfNApUOsGPF4xJCIO4cA3MzoiN32UK298fDHqB/eDC5vetNBeDv+Fk4m4Wh6fTOeDEe/p6OwdzmdDL+GAzg/B8dpemTk0m2eHWQXbC6fFxQ9etUP682RXGdvoCi24jQrgUeizWdLyVuKmVvxPEvCkL2VtHCdi2rXBe9Q5ryg+6EJ3SMh3j+7Vepc5EnCwCJ/bjVvG5ycko/Ok45FRMVFeIbed3NEKHKwl/dSVHNawOcA3pzCyQk8L3wK4PTde64wsfhU5+yrQRC8YBygzy6pW1HbBwKnbltCj7IHsCvyV7/b59j7Y7Vyt7DkFYs5sldVOo/WUSaKUxY7sGvX2uw+5bYLb1+9bpcv6m126zqA0xfRAjt9rcjo1GHpOoxtUJw8vmvotGvsT2E2DOiXd6ENvaMw7EHOr1IMFXUm/NfTGWZF2RbKSlslk6SG7orHjneya/wHXWuUn/AEAAA='}
  @{Path='scripts/bulk194-newsletter-auth-fix.test.mjs';Sha='7E224099C4816D02E086468F35E422D6F44ABC921DB69F3ED167F87EC318ECE6';Data='H4sIAAAAAAAC/5VVbXPiNhD+nl+h6XTO9h3gyzXTackkKQdOw9wdZMCZTidOOWEvoIuRHEnOS4H/3pWFCc4RbvrJL9p9tPs8z0psngmpyYJoUJqsyESKOXG4SKBp/jjHB8xGUKUAH1vr9o+vtGTxVuCCSKDJOUth+MTjKuREbcd9E4xX1zOqZxhxEAuO1RgcckLMT3JyWoF1Ta6bSRGDUo34IXG9WhGIDyfXk98c73iNMoM0A4k4Jt91lIz9lI39VMQ0/Zint4e/H/XgQaWgNcgBxrTiAlSrZ4xY5FxXIGiW+fcf8MF8vskezZjSQjJQfpHhS5FrqCAhZfcvqvkRlE2pK5bADsAUpjR+2tPe0a/P7V2UoGuINQZwLQ2Ei9k1MqM8SUF6hvPFASE2ZiwSE4IRjTnV8cz14dHoGKl3k5zHmgmOr38GYeRKuGv24FEP4C5HD0VepN5GC/f6n9XNWy9a+d5Z4/rwhiyXxEGxydpaDXHrmk1QQEQpqyDz3BT4iIWbgjfBtoaiXt8aqtiEv2j1yQjaAc4giVYYYbyGj2vnp5s/IkNU9EMjmFi/2NoSMaUakAhTaoPxBB77E9fZs6+hw3O2AJCUgu0KwtefF+uOV0XCV6/KTLHr6Ql5T968WSOcFqUgXTTHAYlnEN9atjIJMSRQWiNhKjNs7eDP8u2zSeQmliRPgs4lJ/bz2DS+Oj4wR4HrjAXuU0jB+JQYkYAnGQ6iVvg2ETIGQpM5DvUY3Z9QrHEM+BtI52Opp1Mj7sZZhe/cYlSwDf69TdtmydZtY+0s7A4eFmtDHBOTsfLKsvGAEnxaI5phadO6ohPAuqhEc2lxC5xkaa6IYlMOybp+hbqjoSvFVoizhwpSZ7jH3f+FpGUyz+ld4f/I879ne5M07F8N2kG31+m2Rr3gr+HnIAyDweiiOwz7g79Hg6DVGYX9T0FvH4htZ4jdBHc5TSOXxhqfNVQog1gbLfelb6IaKfApCovm+uXDvgylqc5Vkxy9P9wX5rQperHeFiiYSJ0mcTLJ7gunclE3WoHjVwQqfUo1HVMF9tyPTT62pPBzTlETtBl+vi6JRbGd2QvLXD/l2URec9eOVv4/0rP19sGZxFFKXxzvexK00DQdQCxkUo1LBKie0F+q4VeXnVYY4Cm8c6NlJ0CfmeXzQf/La1FVZYwSdcHTJ1JcPGSC168iOMnlrZoIFFUTPIFTmOOIkgfJMG4OOBWJ2iVWpXR7r74j5Vg/3ynuWbOgHV+9s60Lxr3sD8PlZStsXywvr8J1U97r7Gx8GY0Rs9sbBoOQdHthf2npIvvIIoYqLxqXrPwHOfim6C4JAAA='}
 )
function Sha-Of([byte[]]$bytes){
  $sha=[System.Security.Cryptography.SHA256]::Create()
  try{return ([BitConverter]::ToString($sha.ComputeHash($bytes))).Replace('-','')}
  finally{$sha.Dispose()}
}
$utf8=New-Object System.Text.UTF8Encoding($false)
$changes=New-Object 'System.Collections.Generic.List[object]'
foreach($r in $routes){
  $absolute=Join-Path $root $r.Path
  if(-not (Test-Path -LiteralPath $absolute -PathType Leaf)){
    throw ('BULK194 auth fix: missing route: '+$r.Path)
  }
  $beforeBytes=[System.IO.File]::ReadAllBytes($absolute)
  $currentSha=Sha-Of $beforeBytes
  if($currentSha -eq $r.After){
    Write-Host ('Already protected: '+$r.Path)
    continue
  }
  if($currentSha -ne $r.Before){
    throw ('BULK194 auth fix: existing GET differs from audited BULK146 source; NO files changed: '+$r.Path)
  }
  $s=$utf8.GetString($beforeBytes)
  $importNeedle="import type {NextRequest} from 'next/server';"
  if(-not $s.Contains($importNeedle) -or $s.IndexOf($importNeedle) -ne $s.LastIndexOf($importNeedle)){
    throw ('BULK194 auth fix: unexpected import in '+$r.Path)
  }
  $s=$s.Replace($importNeedle,$importNeedle+"`n"+"import {newsletterHistoryReadDenied} from '@/lib/localBulk194NewsletterReadAccess';")
  if($r.Path.Contains('/count/')){
    $old='export function GET(req:NextRequest){return newsletterHistoriesCount(req);}'
    $new='export function GET(req:NextRequest){const denied=newsletterHistoryReadDenied(req);if(denied)return denied;return newsletterHistoriesCount(req);}'
  }else{
    $old='export function GET(req:NextRequest){return newsletterHistoriesServerSide(req);}'
    $new='export function GET(req:NextRequest){const denied=newsletterHistoryReadDenied(req);if(denied)return denied;return newsletterHistoriesServerSide(req);}'
  }
  if(-not $s.Contains($old) -or $s.IndexOf($old) -ne $s.LastIndexOf($old)){
    throw ('BULK194 auth fix: unexpected dispatch in '+$r.Path)
  }
  $s=$s.Replace($old,$new)
  $updated=$utf8.GetBytes($s)
  if((Sha-Of $updated) -ne $r.After){
    throw ('BULK194 auth fix: transformed file checksum failed: '+$r.Path)
  }
  $changes.Add([pscustomobject]@{Path=$absolute;Original=$beforeBytes;Updated=$updated;Created=$false})
}
foreach($p in $payloads){
  $absolute=Join-Path $root $p.Path
  $raw=[Convert]::FromBase64String($p.Data)
  $memory=New-Object System.IO.MemoryStream(,$raw)
  $gzip=New-Object System.IO.Compression.GZipStream($memory,[System.IO.Compression.CompressionMode]::Decompress)
  $output=New-Object System.IO.MemoryStream
  try{$gzip.CopyTo($output);$bytes=$output.ToArray()}
  finally{$gzip.Dispose();$memory.Dispose();$output.Dispose()}
  if((Sha-Of $bytes) -ne $p.Sha){throw ('BULK194 auth fix: payload checksum failed: '+$p.Path)}
  if(Test-Path -LiteralPath $absolute -PathType Leaf){
    $actual=Sha-Of ([System.IO.File]::ReadAllBytes($absolute))
    if($actual -ne $p.Sha){throw ('BULK194 auth fix: target already exists with different contents; NO files changed: '+$p.Path)}
    Write-Host ('Already installed: '+$p.Path)
    continue
  }
  $changes.Add([pscustomobject]@{Path=$absolute;Original=$null;Updated=$bytes;Created=$true})
}
$written=New-Object 'System.Collections.Generic.List[object]'
try{
  foreach($change in $changes){
    $folder=Split-Path -Parent $change.Path
    if(-not (Test-Path -LiteralPath $folder -PathType Container)){
      New-Item -ItemType Directory -Path $folder -Force | Out-Null
    }
    [System.IO.File]::WriteAllBytes($change.Path,[byte[]]$change.Updated)
    $written.Add($change)
    if((Sha-Of ([System.IO.File]::ReadAllBytes($change.Path))) -ne (Sha-Of $change.Updated)){
      throw ('Post-write validation failed: '+$change.Path)
    }
    Write-Host ('Patched/added: '+$change.Path)
  }
}catch{
  for($i=$written.Count-1;$i -ge 0;$i--){
    $change=$written[$i]
    if($change.Created){Remove-Item -LiteralPath $change.Path -Force -ErrorAction SilentlyContinue}
    else{[System.IO.File]::WriteAllBytes($change.Path,[byte[]]$change.Original)}
  }
  throw
}
Write-Host 'BULK194 AUTH FIX: Newsletter history GET access is guarded; existing SQL untouched.' -ForegroundColor Green
Write-Host 'Run: node --test scripts/bulk194-newsletter-auth-fix.test.mjs'
Write-Host 'Run: node --test scripts/bulk194-newsletter-histories.test.mjs'
Write-Host 'Run: npm run build'
Write-Host 'Then run unauthenticated curl GET checks; both must return 401.'
Write-Warning 'Admin cookie Path=/admin may not be sent to direct /v2/api URLs; browser admin page may need authenticated /admin proxy before re-enabling its newsletter view.'
