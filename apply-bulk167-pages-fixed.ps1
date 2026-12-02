# BULK167: Pages Module native PUT + contract and GET-only verification.
# Create-only files, patches only existing pages/[id] route after strict preflight.
$ErrorActionPreference='Stop'
if (-not (Test-Path 'package.json') -or -not (Test-Path -LiteralPath 'src/app/v2/api/pages/[id]/route.ts')) { throw 'Run from SourceIndia Next.js root.' }
$root=(Get-Location).Path
$target=Join-Path $root 'src/app/v2/api/pages/[id]/route.ts'
$original=[IO.File]::ReadAllBytes($target)
$existing=[IO.File]::ReadAllText($target)
if (-not $existing.Contains("getDetail('pages'") -or -not $existing.Contains('export async function GET') -or $existing -match 'export\s+(?:async\s+function|const)\s+PUT\b') { throw 'Pages GET handler differs or PUT already exists; refused to patch.' }
$files=@(
  @{Path='src/lib/localBulk167PagesWrite.ts';Sha='DF0441DAEE00449C52B955266418AD40B54BC614D705A827A58445B0703D6AA4';Data='H4sIAAAAAAAC/6VW/1PaSBT/3b9iO+OYxIsBrLQ9bOCoYuudBQ/wejNgmSVZcGvI4u5G5ID//d7uJhKh6tzcDAPk7fv6eZ/3NoX9ffTp6uKP0rv3FTTFYyLQ5VXXQ02GZpxKeJxRecMSiXCMqGARliREf9ZRiCUeYkFAHiIcTmiMBBGCsthD+4UdOpkyLpGcTwlaoCZ5kG1ylxAh0QqNOJsgKwZZQRB+T7h1vKHfZrNT8H+Jg1uytpjMxV10uFZeIJxAbpz+Q8K6yuAM37kmF/jXwRPS4nQMiWUOfitEdFiIWICjTL8OHvIezWEQsCSWp1mJP7N/qgIudgIWQ3mcTKO5bw9ZOK8k8W3MZrErJJaJ8A+LRcevtomYgibxfggWaz13YRTcG4JDwkVlYZ3g4IYcnLBYchZZFStmB0IyTizX+luLSSwPugDWQWsqAXOhdURMRyNrtXKO02RoeAaJ+zbHs4qQnMZjSKDwvVc6+PW6Hy6KbulotVvwoM1S6Th7e81kMiTco6KDR+Qc4owJt41Qazi13EMlTqIoi3XDhGzd+rbIR7I1WOpoWTp83/eK+lNaViqlZb8H3/1rZ7dATQYC8iYPuhGjJA5UXWiYRLfAzT/xZyCe7Sx20Dqab085C4B0HonvvdNPgy+tTrdWsyzHgwwmNrhLtTOyblk0618bGxacyITHKK/YbJ02Bo3mX2983wJ5mOjcLLS3t/NELx2kwWX9c6Mz+NY+78JPo1n/dNE49cFW8oQYKwOWrX4cEKCCXat8X/YGB9eOfYeXCo6lgMkasgcHjnbNUQZUVo6jfWVPXkTisbz56JcOPyifG/Jq8XhnleGLxTwOtlC+moINuYQtYHNyV8lNrQvtPg+zzlYugVVUkI8Zl6vQFzqy32zPo3LkOCmmejbsxQTwghgVq55fG3B6l1BOQs9auUfFkuqF9rk1zy/6TEce0ptgGdwYZ28zZxt0es6JgiDbfyEVeBjB0oMlKGhI8lsw5z0bON/MnK0Bc44hKMh8X03Kc9HO43sc0VCvX/BgnBazlAvf8XQa0QCrTvULemvUKn2xf7yEr91HUgAoXrpAvDGRthWka0LtVMvRLH8ug987reZT/EvldVHAH/9Z74Zclq4U/u/tqYz74S/ZWgGZs1ymS0M9VEvFow/l9++eTSa7KCRjKMJ8TExCGuWImGHOViuIJJ8v0tWLZz6eYaqW8B1Ef5C2Tgvk2Qxksf9zaBXUVzB5U8wF0evveBUoii1eaau2ynq6Mk1V7pZL1Rk20gWp1cKGP0ggreWyzjmeww7Wv3rande4o+6RHHEMIEroK3OYd9QmAePhRzPCbopf1ZAsTUQ7kVRGRKVjNK3HNPVpSETAqb5znuisTVOogfPFn4irh+VyKs652rbZPqy+K5ffll/DQcdCjKO8g01cwqH/s0vcsOVNOHwuyIUyWr/5xEwqhyM6TtKxKRcfWQoHMdHbNeXoDsrJUp6GQzVMJ49iyMAcrDW9IYF91uU4FjjTMa6gkB55oEJCB679LTvyQIJEwo7Ov0v1rqu21WlcNE66et0MALKzdutr+ur37Uuj3cgO/Bo6a7XR1eVpvduw3B4Nr3VohVEWN+2Ns9gKD+8t0RBiQrovLFmhQRxBF0LdpCM9Iei5YmzLZJOm22l0TcP9mpvrNzwl+iYLB1j6zdY329msDMpZU9PdZJyblZqizNlM/B+E6x1Y626SwJcJ+CSWGJCQSndCJB6YY/33lsxnMLDmYcMgJEAx4gacpFXmCn6pnxfnX8+7qJRr5lZRAZtMqHyta2k4y9VxKgqgXvFavXiidCkaoqwdOws1BC/RJDVcKQK8dC+b2CiJ8T2mkbqbc6O3GtEYR5G+EtIYNY8DXGa+V/AK9C81ORff8wwAAA=='},
  @{Path='scripts/bulk167-pages.test.mjs';Sha='5031FA87DFB0FEF598CFE078302F7F5C69EBBC04FE412BDC23E17F084F21937B';Data='H4sIAAAAAAAC/61U3U/bMBB/56+w9pJkC81AfAlUpnQNdBukGUnXB1p1buxQr4md2Q6CAf/7zkkG7camadpDm3Pu7N/HncOKUkiNNFUaZVIUyOKC0EOzto5Yk8RKUbmWbt54SkuWPtXdSYrJCctpfMvTh9X6TFlHG6ngAGJqumX3eLXWLl2r0tmB5RxtGGTb4liza4pOgwSVkgLYNSUIc4KiUYIwIZRYru10j++aQ2+65jjbUjL1cFl619vwYF6Jr6jyLhmZelJUmna0AoiGfKfAOl3YN65Hb1qVwARlFU81E9xAe39bC6SeqZ1X+XJrb39UEqxpBFSg5uFRoZDsinGcI5UuaIFrcaC0BD0UZYzmRK1JVCsSczb3cpHivNdAmMPVWLJnFSq39mHGCPJjxIj3a77ej6qa6O/zXMAMiIo/VzGK+n4SoNpwFEPXNNM57U7euISqVLLS+GSWLcgM6244HE/siYPGg+Ci2QocoWbNpo8+uoINLjS9YLx2SeGCosY+GA6had2Ef3crE9JudpUYeisydGmFw34wC8JPlmsBBKlqCFj0Rmcf4IhZ5J8G8Wx88S6BRxD6vbOgD+l+bzYYxkkThf55ABGu9ALYfqPENxJO8Ffzsg1j0DKspVhTpzVVLG3VYTzNK/DONpwct/5fsUVLzBVups94Mjd9gSvyPh6G/9WIOQVuyRMacD8ZXqCm37CQIs/nOF1CmIqiYBqCrdc7B7v7exBt7+7+UdeqJNgO75hqFQ2SJDLtncNAYdl8CgTPb1t1T1x5PQ6GK1ykdLnZXrvNehY3F1qXneKLavgBAF0vqHNT52e36pFVnvXKnP447kRQFQp9/mPqCwqtJRP18hB+l9aLz1M7gvbfw/fgPvKTt4P7fnAWJIHjMVBqpH4HfvJurG8FAAA='},
  @{Path='scripts/check-bulk167-pages-http.mjs';Sha='17DC466B016891516137D57FC88FEEB6C90BF348F52A13E5F786EE5A3718D691';Data='H4sIAAAAAAAC/61T70/bMBD9nr/CH1AdryFJOzREImvqtsIQCFVrkSaVDkxybT3SOLKv/FDp/z47gdEy9mVaIkV2fPfu3XvnTJUGiVYKuV9plYExIZS34afz05POh/3Ls/730eX5t9PHRzpHrJIo6nT3w9i+neR9HMeUhRqqQmTgRxfRThRQylKvACSVMIbHwVTIgsepN1Xaz+pi40rgPLgTJU6ImpLxmEa33UhUMqrEDEx0sP3QYC/em0zYyiOoH1YNhubiTkgkU8Bs7jv67Rp1ZeSsFEXSu1Yah/U6RLkAtUS/Y+nGLNCQSw0ZJnQhyqUoaJCJbA4JLdWuQaWBrlkqp74ODQpcGs6548rqyqqAsFAznw56wyENnmMCetQf0cBRYKlrvN1O11AY2E467B2fvpkUULivLCfIaS0MS51sDmTtkUy4HoH9iUVeACBcWOusfi+p3tprxJI5f8vaQe+of3n8JfVsszJvtaIf487uweQif7cThQgG7V/mZG9QXBn+yiralnn6n3x5w4UG81rlD0+wOvxpVOk/n6gbvuFSN45bLRfcfEPbNudny8U1aNdJq4UPFdiBqw9RYgH2nBrUspzRdFNcdfOxMTj5u2UstVGN1cmz4v/ulJsVspU1PDkekFtRyJw4rUkOaKOJb+zVeuUgc1duM/nqKYAMe4d98nU0GiTE9cN3Vo7xmjhKduPqr6/qaXdL9ntK7iV+VjnwTur9Ag5z3FkhBAAA'},
  @{Path='scripts/compare-bulk167-pages.mjs';Sha='C63FBB1AE4AEDF45BB9CE7C55A31557DAEC875DB657FDE9B84716867F2F94883';Data='H4sIAAAAAAAC/51UXW/aMBR976/wJITtkTrQSauaKK1YSzfWriBopVaUtU4wYAhxZhsKo/z3OSaw0bGXwYPt6+tz7tdJJBKlQcLmOkCpFBFTirBkRj7dXV9VPh4/3dTub5/uWtevr3Codeq5buXomJTNv+J9KJfLEBPJ0phGDLmPbsF1IMT+QWRR2TyVBm8/cO2+2aq12zn2fhjeR+9yELzMMEXMSCwGCLav6k0PKKbBHjygBRCSD3hCY1BbvwfVZh2EVDGAXrgeiqkG7uzIpSnHxFBtI5xzjcrYX+Up8F6wL/hm9XPtqX6xSTSleqiCDswR3ZQOmHJPdn+w65t8eK9YdL93Kocn3cfe+4JLNFPaWDG2ICSdqiF6AwRL5n7DlQg5oTH/yYJZcFqVki4IV3ZFM3w2IxOaoq0P9mbFol6kTPTBLAgCKMIRizQ8a9iV9KWY1BItOVMoN7H8OMNECakR6tCu0wm7ODilpvYRjdm5mKRUMhRibOlQZ+zMMwezbqnRHHex4fcPYtOlCdXRMCg7Pd7vm4VJKWRQ9g/6QqK8hsDEaGuAl1oulmtrhzphN6AvlGvQNMFyxQiNY9TpMwOIsrktpc5S8YHptVcNTcRtuyeaT5jpMqocmSnFTkSjIfNgIg6VFpLBFXbWEPl8/S9KF/t5pCNnvDdSSkZKJAg7Yb7ZPmE/pjQOKFGa6qky7QnzbbH4td24MQfJkwHvL343FI0wNo7/vB7jNfhGKJbiDH6r3p5/gR68qF9eQid1nq3gC8sN9+rZed6otbAMt1bsWwlmIHhHfzfmvQedN3GMzMzE3Gi47Bxn5YK5+P72HO96Yn8dqB2TUsnLxqRU8lcRtS3CSzswxrITRK3VarSydBiZGBajFSPctXI3Ps+5YkGrVr04bNxcP4BmtVW/ffCArYnJ1nKuQFYac8qYV8Aim5OlzcuQ3by+Wgv+83NxLnosqPgHvwBQJ/2SSgUAAA=='}

)
foreach($f in $files){if([IO.File]::Exists((Join-Path $root $f.Path))){throw "Refusing overwrite: $($f.Path)"}}
$created=New-Object 'System.Collections.Generic.List[string]'
$utf=New-Object System.Text.UTF8Encoding($false)
$patched=$false
try{
 foreach($f in $files){
  $compressed=[Convert]::FromBase64String($f.Data)
  $ms=New-Object System.IO.MemoryStream
  $ms.Write($compressed,0,$compressed.Length);$ms.Position=0
  $gz=New-Object System.IO.Compression.GzipStream($ms,[IO.Compression.CompressionMode]::Decompress)
  $output=New-Object System.IO.MemoryStream
  try{$gz.CopyTo($output);$bytes=$output.ToArray()}finally{$gz.Dispose();$ms.Dispose();$output.Dispose()}
  $hasher=[Security.Cryptography.SHA256]::Create()
  try{$actual=([BitConverter]::ToString($hasher.ComputeHash($bytes))).Replace('-','')}finally{$hasher.Dispose()}
  if($actual -ne $f.Sha){throw "Integrity failure: $($f.Path)"}
  $path=Join-Path $root $f.Path
  [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($path))|Out-Null
  [IO.File]::WriteAllBytes($path,$bytes)
  $created.Add($path)
 }
 $append="`nimport type {NextRequest} from 'next/server';`nimport {bulk167UpdatePage} from '@/lib/localBulk167PagesWrite';`nexport async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk167UpdatePage(req,(await params).id);}`n"
 [IO.File]::WriteAllText($target,$existing.TrimEnd()+$append,$utf);$patched=$true
 Write-Host 'BULK167 installed: existing pages GET preserved; QA-guarded PUT added. GET-only HTTP and parity included.' -ForegroundColor Green
 Write-Host 'Run: node --test scripts/bulk167-pages.test.mjs'
 Write-Host 'Run: npm run build'
 Write-Host 'Run: node scripts/check-bulk167-pages-http.mjs'
 Write-Host 'Run: node scripts/compare-bulk167-pages.mjs'
}catch{
 if($patched){[IO.File]::WriteAllBytes($target,$original)}
 foreach($path in $created){if([IO.File]::Exists($path)){[IO.File]::Delete($path)}}
 throw
}
