# BULK153: FAQ categories complete 7 routes (3 existing GET + 4 guarded write).
# Apply from E:\nextjs\sourceindia-next-new. No database operations occur during installation.
$ErrorActionPreference = 'Stop'
if (-not (Test-Path 'package.json') -or -not (Test-Path 'src\app\v2\api\faq_categories\route.ts')) { throw 'Run from SourceIndia Next.js project root.' }
$root = (Get-Location).Path
$items = @(
  @{Path='scripts/check-bulk153-faq-categories-http.mjs';Sha='C2B017FC03D08E13201BEA37427EB7112A39519587F4A7D787300F4C5F3005D0';Zip='H4sIACc0DWsC/4VTXW/aMBR951f4oZKTEuIwupdE0cQ6qm5DA5HwxFAxyQ3xZuw0dtohmv8+G9BYhdY9JZbv+bjnXpPra5TommUaCdnLashBaEa5QooWoHdIbeVPCM0l2jaaaiaFuSplw3O0BkQ5l8+Q++iadDJzpdGaKoidqpYZKOWDePI/zsdf++8HD/PZ+OUFl1pXISFcZpSXUulwEAQBdv0aKk4zcMh3ckU8jN3oRKhBaRUvFng6SVLsYfL0jtCKkYI+PmRUw0bWDBT29oJuIcSPtGfE14A9Zew2Kuy3S8+A5//Gkv7/0J9G41E6epNANJwfhIbp7f0bleRIbBTPCsuow0GjiioVB15BGY+DqFPI2jlGsNiCLmXuVVSXXk41XSJZHINx97re7Y9lNaiYPlOmkZlcVjp2FN0DZn8iKIHmUKtwjw1Cm0n39K4CHGJaVZxlh/GSH0oK3Hprme9CKxbHsW3uQyNyKJiAPPySTL75ymyN2LBi59gi1zOrw2rIdIi3VDSU49aNWOEsboK+dxMMlj4TGW9yUI7x6R+bd92DdcnB53LjrKbDJEFmAxnk6OpkujV/tgn7PSPblRvZvLrdqAWu4DXP3fDz+JIgvGCwUVuG1rRuAoOzHahrE/9qNJtNZpdMKw/8rdlvuoG/SDqvPJzWHiXDuxG6T9Mpst3FlkGpFlmL5mDBLUon6dCeDiP1OYiNFTFPwARoK9w/7+kX07cyh7gfdX4D8nFeXrsDAAA='}
  @{Path='scripts/bulk153-faq-categories.test.mjs';Sha='B2F8E5753F10B968AA900B557CB69EDA6C478343408403400D5420B15BB8229E';Zip='H4sIACc0DWsC/4VUa0/bMBT9zq/wpEpJpdJoL20ayiYegU1i5VE2PhBEnfgmWDh2azstVel/33VSaFNa9iVx7HvPPefcG/NiqLQlFowlmVYF8aRi8M19e3s7vD6lxoBunNc7gbGapyuBMw2UHXMB/alM56sJmcGoVEksk1ADoWd0GtDhMBh/wBcPMjq6S6mFXGkOy1itlA1XQf1Ba+YA5oFWpYWuNYOOV9rsq9d+zuEWii05N5zdbk/MNWdbElHtGPSu4Qy256OkZnolUvAkECql4qAUD+8/fzymo8Na6PRaI1eDUN4Syjnve+hCziUV5AupyhHDc0ltqcEQqoGkCukA8zp+O/w+21l0qFtQm977zrROECcn0VWcBO29jYfnZ/36dC3ZmbCavEMypf1aINZMiMrIjYenyPn8j3seRafRVeTdths4rgsdCRNyCXn0OPQHcZy0Zg5hjqtB2yEvbLMozLzVsTpig/GNinVUpW3/6vBnzX7+Yik8cmO5zAn6yMdAXD2Dz4JySSb8P27mYJeNwwldt7WS24yaHkx/sfW42l6MO8FFkyAVgkzcRJB7KpkA7diNSmRGLvZJjqAvBJctkbSAuiUpCrKwUt4N1ZC92mMgYH1v6LitbPUrK7GlWKvpBk50o6vwuLghsGskK2VquZKkNXO8sNF+3ej5i6coiArfwSwAg1oHA8mBhdmSwwU9wVXsowdxO8jbT083t+2uAJnb+86nhnMLewg3JKNc7KZCGWAEiQy1YmXNCT0l6AZ1c0XwP5aW2+nmljuRAchx3O2dHUV3Ue9vGIbeEst7/dtUKSzpoex3YTiibrHe+yrG8gKHsE8ziJwVW5BwQA6VlFCVi300YBOWVkIkNH2I/eYk9S9OSWnwqkhUiarHVHOaCHd14FeqtEZctIYXVE/JA7zlAjZkcS1P7zjbyOL6Z3QZkWZgGP9YVcYUmJ6yv5dJcSueaTqJ58/M/wHwhuyHiQYAAA=='}
  @{Path='src/lib/localBulk153FaqCategoryWrites.ts';Sha='BBC18CBDC1459DFA0CD139D4BF9A7AA0D140CF464EC11A8E871396D294A911C8';Zip='H4sIACc0DWsC/+VYfU/bSBr/n08xSKuOXblOQot216nJBWLa7KYJTcJWJ46NJvYEvHXGYTwGskm++z3z4sQJUKhuT7rVCQnGM888r795Xqi8fo2Ozzu/1g7feui0+RmdEEGvUh7TDN3xWNDMRR16RcK5hybkxpzOT1ImeJoklLt/ZO4eeo26RMS3FH0IhuiasAhOMjTh6VRzr/2EOJ2SmKGciTQPr2nkohYRZEwyagShiE5InggkUtQKuv+UbCt78XSWctibzyhadOm96NObnGZipbljBluVjPJbynF9m/osTRNQlNFQxClz+jQD7gMqPlISUe700zupwRkJv9I1u+k8u0kOKjP4iDO64bjgYFQ6PT9vtxwRT2N2NSATGtzkJFlrkkbUC/l8JtLSvSQNSdIMwxQMLwwubvyjksTjymMUwGAvTFkmwG2zZO5b4zSaezn7ytI75mSCiDzzD6pV2z8Cs2ZASSEQKVN0zkITONfK0Mxb4BMCLn9jooY90PVNJlJO8Wpl142knJFbEidknFDfAsZKsrWgnKfcwx2pJYqKkJWI8co5rL5ds2GpOAVTojKPKc0yckU9fEpuCoTNJSWaSFLg8K76bs0hjnoT34ojLxMcHA1sKr9f1N78fPmvaFF1au9WP1RcwIsAEvvVq24+HQMM40wGpM2AN+WW3pQEdmOz9lieJODZCoD+jKcCgIEA6lcxM6Z5iKCMzggHFVGSprMxgAN9bm7sbnZbQBFyKhDhFE0BFQQcOXclVum9ivkkZwpx5QfzmXyAlcXpjVcCsUPZrdcF3PwycEGhENwUsFt/ppcunNqLPRRPLFi53V4rGAXd33zfx0AR5UoIXi7l4aB33j8J2t1WuzmCZzw6aQ6DD71+OxiMPjdHX/rtIayCbvO4E7T2gUEN22BDzhl6ECJIAmERouJlxpmMdOSqSMlYIx2qaNwlU+pLDVrHo27zU9BoYOzckPX2txUrX7pOM+FbhtXH3mAod21XpJ30jvIT8L4lBYM39rXY5VL/BXu0wOVyv2I1vN+XI9u6IUuJkWUGERqn9zbsj5Y/2JVYQ0fftOHGBa4d/OhW4aeGHaweo9QE1p5Xw5duzMIkj2hmyV37Ka+1szQBp0VbYIFo5zF/xG0AFMAejV7goWHv16Cr/ENyce0DS9c8a/eKCgvLXcDwn0SBwVaUnIYUknHky0MXkgEX2ZdYXFv4mAJqOQI6fZTEIbV+tD2MtWcLxdyEsitx/f7twXJ5nE8m8MDGc0E7andNZYPnH54W0qVzd1KlZahl+ttwccq769tPuho8vGX0jptrGzfrt/3QZ3of23WwWK/theDzBXwyeofO+51i29V/wc7iQDLLeVKcPKVkT51CSWNxKf4reFjh9eL77qz2kLmg09dqb49kcxZu8oxM+g9Sy9eYRR6GTAWwxEuczyK90LUBy8SivaRD7Zs0+cBZQCQoE280mURYVTluf514T2MGWcLSBBB1vTj6qfbzQeEeU0V2LTa6QsVPUUL4lawl72pv7RUimdbOPPin1ZKlXsN+J1VsHi4msxkAXYGlIqsktp/RKzDQRL8Mel2l0+G2Tgnk/1uS5LSoyXWJH7XjkzsSy7p9oyvybtSfENlmcDveSITaXpK40m5QApZLaXM60QrIZJ6O/wB1oRI0OSdziIj6a6nz50wty0WG0QPxBVTgcaY88hVjedpX3+91nXaMK450zCT+ZKkq4U1uaxau3gXlq69e7W7VXqiyvuCic0i1NWQ1Q9mB2vDqURVZLUr0t/uYOcWLWqiqb/olb0sRSc4UxFdbV3UoTAjMDaarENaOgEDslw5c2Jxa8C7Ke+aNHBwervf/CpdsFW9p22PGb9su1fEequt8h08gI8XwGvmEhBTJFg/SEGUR4KPcYi+go9OX63m+7u7qSr5ZG5mGSueuaESEB1zoUqU/nce2N1emccxoAvD18SDoBCdD2X4VvhiBb5oD6CwdKdqRMo2BzkaKs+GNTvu9TyUGchz68jHoBztM/QbqtD+1h6iG6+uGnUDhlQnaCr2dEWTtAehpF5r8gqd32aVJGqFL72mYC/oevHhxeWRpi5yLOLq060XZgAsX1ctGQ/ljVd+tBgJGlYyotTVh3gMtQPaZHm/eF7PDkb0o+jn/sXHE0hk/GhcwLLX/cCazIdxnO4KW0NrTScxopLKjpDB2RmOZxDeUwMM4ALbcMYUyOCxZYdcL18oJzvCYMEtSK830gQHpkS8RX+InB1XZyAMfmkCuKB2F6XQaC2vjW8WoyNjAWYl4lJeraCw55SxWawbbjllN5GiRaNsbLodoam9CUS+mhZ3oaTiebiaH3cK+Kdy6UfAfnTKUWzRBETP9ZVwJM04mG0RlWdE/OEW7oG5jlWowdCSauOCjv1x1uskmZdRpk0JwDGTaAubKsw+BvjOVH1m43R0E/SFqd4e9nRdovezx2ui3Zuc8GCCr4cifbu8L5DP128bOxWaSh11jjEyFKvttbWghl3apYHxzoDXaYKcUEq9oB0hkhY4Bagxvjot2ZK+cA92wyjF89QQktGXfgITDyV0xLP8l6IDEJodwC/gq0lhWcpluCupiyF8/zSfwZLrO/wKe6H2cCTD4mdTpyoBBWbJwkaedYoVOe310ftaCcQvbJsXKLFdwNjX6EZNBix2hFtaMdgA7CIZIospvFP+zaZRw6itIPlFXAKgvwKajtH4hPI3kb8AzBkQ+h8YI/Pq/i8a/LX5a0LMAfl7cd2Aj8YWx11GDnjkP5b+WJuC9OX421jNZ4kqhHijQ/X3STzF7/B+nn/8w77wszWhcfHeC+TfiGHscfRgAAA=='}
  @{Path='src/app/v2/api/faq_categories/[id]/status/route.ts';Sha='7C39CAD7D074ED3DB137FD3FCD9B8E54DE34EFCFD48B006D5C9A741E03B8830C';Zip='H4sIACc0DWsC/22OQUvDQBCF7/0Ve0sDxSDiJVVRC+JJigqex820TpvMJjOz2hD2vxutQg69DW/e+/ioaYOYs75FNzzhwZ6xi6iW3EZC4zIeo0JRPlGy5YyO7aEF8x8P0K3AcBukfzGwqP+b26Km96IOHur7WO/PLy8m1TchQx1ZePhl+cBqTiIbNXidcahwN3mD9uzdJrI3CuzWd6+rx7lgV05cF6OPQKOp/DvK9ehBilcDVaWaEG/TTcoHQYvC7rT9D3Uxhy8gc0dMfkZVvkyzb2Xkpr0kAQAA'}
)
$created = New-Object System.Collections.Generic.List[string]
$edited = New-Object System.Collections.Generic.List[object]
function Decode-Content([string]$b64) {
  $mem = [System.IO.MemoryStream]::new(,[Convert]::FromBase64String($b64))
  $gz = [System.IO.Compression.GzipStream]::new($mem,[IO.Compression.CompressionMode]::Decompress)
  $out = New-Object System.IO.MemoryStream
  $gz.CopyTo($out); $gz.Dispose(); $mem.Dispose();
  $bytes = $out.ToArray(); $out.Dispose(); return ,$bytes
}
try {
  $utf = New-Object System.Text.UTF8Encoding($false)
  $needed = @{
    'src/app/v2/api/faq_categories/route.ts' = @("getFaqCategories",'export const GET')
    'src/app/v2/api/faq_categories/[id]/route.ts' = @('getFaqCategoryById','export async function GET')
    'src/app/v2/api/faq_categories/server-side/route.ts' = @('getGrid','export async function GET')
  }
  foreach($p in $needed.Keys) {
    $full = Join-Path $root $p
    if(-not [IO.File]::Exists($full)) { throw "Missing existing native GET handler: $p" }
    $source = [IO.File]::ReadAllText($full)
    foreach($fragment in $needed[$p]) { if(-not $source.Contains($fragment)) {throw "Existing handler contract changed: $p"} }
  }
  foreach($item in $items) {
    $full = Join-Path $root $item.Path
    if([IO.File]::Exists($full)) { throw "Refusing to overwrite existing file: $($item.Path)" }
  }
  $updates = @(
    @{Path='src/app/v2/api/faq_categories/route.ts';Import="import type {NextRequest} from 'next/server';`nimport {createFaqCategory} from '@/lib/localBulk153FaqCategoryWrites';";Body="`nexport async function POST(req:NextRequest){return createFaqCategory(req);}`n"}
    @{Path='src/app/v2/api/faq_categories/[id]/route.ts';Import="import type {NextRequest} from 'next/server';`nimport {updateFaqCategory,deleteFaqCategory} from '@/lib/localBulk153FaqCategoryWrites';";Body="`nexport async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){return updateFaqCategory(req,(await params).id);}`nexport async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){return deleteFaqCategory(req,(await params).id);}`n"}
  )
  foreach($patch in $updates) {
    $full=Join-Path $root $patch.Path
    $current=[IO.File]::ReadAllText($full)
    if($current -match 'export\s+(async\s+function|const)\s+(POST|PUT|DELETE)\b') {throw "Existing write route: $($patch.Path)"}
    $edited.Add(@{Path=$full;Original=[IO.File]::ReadAllBytes($full)})
  }
  foreach($item in $items) {
    $full=Join-Path $root $item.Path
    $bytes=Decode-Content $item.Zip
    $sha=[Security.Cryptography.SHA256]::Create(); try { $actual=([BitConverter]::ToString($sha.ComputeHash($bytes))).Replace('-','') } finally { $sha.Dispose() }
    if($actual -ne $item.Sha) {throw "Integrity check failed: $($item.Path)"}
    [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($full)) | Out-Null
    [IO.File]::WriteAllBytes($full,$bytes)
    $created.Add($full)
  }
  foreach($patch in $updates) {
    $full=Join-Path $root $patch.Path
    $current=[IO.File]::ReadAllText($full)
    [IO.File]::WriteAllText($full,$patch.Import+"`n"+$current.TrimEnd()+"`n"+$patch.Body,$utf)
  }
  Write-Host 'BULK153 installed: 4 write APIs, 3 original GET handlers preserved.' -ForegroundColor Green
  Write-Host 'Run: node --test scripts/bulk153-faq-categories.test.mjs'
  Write-Host 'Run: npm run build'
  Write-Host 'With npm run dev: node scripts/check-bulk153-faq-categories-http.mjs'
} catch {
  foreach($edit in $edited) { [IO.File]::WriteAllBytes($edit.Path,$edit.Original) }
  foreach($path in $created) { if([IO.File]::Exists($path)) {[IO.File]::Delete($path)} }
  throw
}
