# BULK198: add exactly five missing Express method/path compatibility operations.
# - Reuses existing BULK153 guarded FAQ Category writes; NEVER changes completed underscore helpers.
# - Adds a distinct read-only plural membership plans GET supporting original is_delete filter.
# - Appends only missing methods to compact FAQ GET route files. No ZIP, DB/schema changes or React writes.
param([string]$Project='E:\nextjs\sourceindia-next-new')
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=(Resolve-Path -LiteralPath $Project -ErrorAction Stop).Path
if(-not [IO.Directory]::Exists((Join-Path $root '.git'))){throw 'BULK198 requires target Next.js Git project.'}
$required=@(
 'migration/phase57-express-endpoints.csv',
 'scripts/bulk196-inventory.mjs',
 'src/lib/localAccountDatabase.ts',
 'src/lib/localBulk153FaqCategoryWrites.ts',
 'src/lib/localBulk141MembershipPlans.ts',
 'src/app/v2/api/faqcategories/route.ts',
 'src/app/v2/api/faqcategories/[id]/route.ts',
 'src/app/v2/api/faq_categories/route.ts',
 'src/app/v2/api/faq_categories/[id]/route.ts',
 'src/app/v2/api/faq_categories/[id]/status/route.ts'
)
foreach($p in $required){if(-not [IO.File]::Exists((Join-Path $root $p))){throw ('BULK198 prerequisite missing: '+$p)}}
# Fail before ANY changes if installed helpers differ from the expected behavioral interface.
$helper=[IO.File]::ReadAllText((Join-Path $root 'src/lib/localBulk153FaqCategoryWrites.ts'))
foreach($name in @('createFaqCategory','updateFaqCategory','deleteFaqCategory','patchFaqCategoryStatus','faqCategoryQaGate')){
 if($helper -notmatch ('export\s+async\s+function\s+'+$name+'\b') -and $helper -notmatch ('export\s+function\s+'+$name+'\b')){throw ('BULK198 guarded helper export missing: '+$name)}
}
if($helper -notmatch 'SOURCEINDIA_FAQ_CATEGORIES_QA_WRITES_ENABLED'){throw 'BULK198 FAQ write safety gate missing; cannot alias.'}
$member=[IO.File]::ReadAllText((Join-Path $root 'src/lib/localBulk141MembershipPlans.ts'))
if($member -notmatch 'export\s+async\s+function\s+listMembershipPlans'){throw 'BULK198 existing Membership service missing; do not override.'}
$compact='src/app/v2/api/faqcategories/route.ts'
$detail='src/app/v2/api/faqcategories/[id]/route.ts'
$one=[IO.File]::ReadAllText((Join-Path $root $compact))
$two=[IO.File]::ReadAllText((Join-Path $root $detail))
if($one -notmatch 'getFaqCategories' -or $one -notmatch 'export\s+(?:async\s+function|const)\s+GET\b') {throw 'BULK198 compact FAQ GET root unexpected; refusing edit.'}
if($two -notmatch 'getFaqCategoryById' -or $two -notmatch 'export\s+(?:async\s+function|const)\s+GET\b') {throw 'BULK198 compact FAQ detail unexpected; refusing edit.'}
if($one -match '\bexport\s+(?:async\s+)?(?:function|const)\s+POST\b'){throw 'BULK198 compact FAQ POST already implemented; refusing duplicate.'}
if($two -match '\bexport\s+(?:async\s+)?(?:function|const)\s+(?:PUT|DELETE)\b'){throw 'BULK198 compact FAQ PUT/DELETE already present; refusing duplicate.'}
$csv=@(Import-Csv -LiteralPath (Join-Path $root 'migration/phase57-express-endpoints.csv'))
if($csv.Count -ne 516){throw ('BULK198 expected 516 Express registrations, got '+$csv.Count)}
# Build updated in-memory copies; never edit underscore variants.
$utf8=New-Object System.Text.UTF8Encoding($false)
$prefixRoot="import type {NextRequest} from 'next/server';`nimport {createFaqCategory} from '@/lib/localBulk153FaqCategoryWrites';`n"
$prefixDetail="import type {NextRequest} from 'next/server';`nimport {updateFaqCategory,deleteFaqCategory} from '@/lib/localBulk153FaqCategoryWrites';`n"
$rootBody='export async function POST(req:NextRequest){return createFaqCategory(req);}'
$detailBody=@'
export async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){return updateFaqCategory(req,(await params).id);}
export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){return deleteFaqCategory(req,(await params).id);}
'@
# Support CRLF and LF; preserve existing content bytes in rollback.
$oneNew=$prefixRoot+$one.TrimEnd()+"`r`n`r`n// BULK198 compact-path alias for guarded FAQ writes`r`n"+$rootBody+"`r`n"
$twoNew=$prefixDetail+$two.TrimEnd()+"`r`n`r`n// BULK198 compact-path aliases for guarded FAQ writes`r`n"+$detailBody+"`r`n"
$files=@(
  @{Path='src/lib/localBulk198MembershipPlural.ts';Sha='E9B0E1D870AEB20C309C5E0B721EF22F196CF069A13E18DF523399CDB8E38C95';Data='H4sIAAAAAAAC/6VVbW/iRhD+zq+YkyIZImPCXdpLfTFpLuHU0+UFkZzailKysQfY3nrX2V0fQcT/veO1gZDmPlVCFt6dl2fmeWbc2d+Hj18vvnR/OQpB4IzFS8hErpmAS0zvUZs5z2AgmDSgkSUQK2k1i23QgH3oP2YajakdQ0g3Ls5jqHKLJvjHQLv38u6sjKOEQB3M0J4Kcblz78LfzrkB+l1d34KdIxguZ7lgGjrbYJOMrEFwY0PgFkyeZUpbAyqzXEkqg5tJggItApMJJAoNSGWBJQlQ4hvLbG5ctmFZnpJiGcD52iqeMzlDwEeKT8mp+jQrYyXPyoFUJblAUBoSZtk9M4Q0nmPKyrCdBk9LRGCXGcLqCh/tEB9yNLaAqVYpeJKOOgb1d9Teh13roVqcU8gBi7/hxj5dmgfxtpPRCze4dVkJFTNxGscql/a8RrJ2+rUj+H3nNQsK0CBSjSV+TaZkEjXLMsJcfpNqIX3jOhS9PThoRb2hMzFInCrp7PxVZeDPqX3UkHDlnTGqvl0T7IWeVG1jlUbP9/5wxyht+5YKbF87koyzMZJPp15RtD7UcAyxFtvo7gXXE57A6Q3wxM9zekiWom/y+4nlVmCN1s80j9GfakQ/p9b6KB9yrjkaP2YWZ0ovyYRoi63v9DFlubA+PmZc4yRhS+NvZOOjiLlkLrcf0wwQ+xNm/TxL6r931MEOzdEls/F8MxNTLhOSdXO1mKPG8BVB+iQZalkIo5HHE+rO6c2ZNx4XLVKh03vKsoykNvgSlDoidCXNzCxlDNNcxmW8UsMDN6+782OaGh/CZ2prhYNKMMdrDnurBlSd/s4EmUTkEZRi/KpFYJDpeD5gmqWmHtCmt0HuEUnAp83KMRAoZ3be67Y02lzLtZCaq5QawWYYetc0VlQVPpvGKRcWdTneTAi1wMQr/EMSGUWm+/o6lHlZ1ZPMhYjKxyt5oyjqtqiWuhgus9xGlcXoYBxYzdNmGbV0fNP5u33yV7Lq+t2DYq8T0HqyTefR+jH4z5KikepeYt8CrlPL6MrBrSOuc1aHATc3bIqfSf4zMpGtpycJx9B+2z18f3j07ufDo/KgB5v39/8LUXUQSfpfrHnOlBLRazugWfP5prT4cdqL0nW75NyCVHLKZ7l29P108K4MZPVyS4dTf1SjiRyHJx4NPPz+W3/Y31YQnXjbRo60WphxxBaMV6gDfMSYPibHOxtxNO417276F/2zW9hbVfuigE/D60t4sTTMXjWGBVwPz/tD+PgnvLpWzu78XaijcTiqTsaurS96U+Isz4u4nP3Vfw22zfvEuKBhtgqEYjvfDwfQtc9RVzSKxr/uG5ZYlwcAAA=='},
  @{Path='src/app/v2/api/membership_plans/route.ts';Sha='A32A1EE233B32C660983475D8D97B69BE818B3597A301E241DC33DFA1D99DF50';Data='H4sIAAAAAAAC/3WPTQuCQBCG7/2KvZmHkG6VCBFEp0KiP6DbWFu7szo7G4r437MvkqDjzDzPy7zKlJZYcFOCaHdQ8x4qD447UZA1IsB+FTmgG1AQj9SLbk/AqfaU6S2YHMidVZnqDN3HWkZa5ZG2MtMrr6/T+WwIPsQ+DOpnmLToWJBHVgaSAO0RLu73fGwwM0omQWFJwuQ9fqnCo2RlUWzWhzFBtRhUCVsC9oTi39cPIYy70R1m6UUBDAEAAA=='},
  @{Path='src/app/v2/api/faqcategories/[id]/status/route.ts';Sha='7C39CAD7D074ED3DB137FD3FCD9B8E54DE34EFCFD48B006D5C9A741E03B8830C';Data='H4sIAAAAAAAC/22OQUvDQBCF7/0Ve0sDxSDiJVVRC+JJigqex820TpvMJjOz2hD2vxutQg69DW/e+/ioaYOYs75FNzzhwZ6xi6iW3EZC4zIeo0JRPlGy5YyO7aEF8x8P0K3AcBukfzGwqP+b26Km96IOHur7WO/PLy8m1TchQx1ZePhl+cBqTiIbNXidcahwN3mD9uzdJrI3CuzWd6+rx7lgV05cF6OPQKOp/DvK9ehBilcDVaWaEG/TTcoHQYvC7rT9D3Uxhy8gc0dMfkZVvkyzb2Xkpr0kAQAA'},
  @{Path='scripts/bulk198-legacy-compatibility.test.mjs';Sha='7B7C75B9B5C297DD68BF12A5EC9328AF682E4F3CFC381057DC4DDD86A59471F9';Data='H4sIAAAAAAAC/8VWTVPjOBC98yu0J9tg4mKn2JmFzVABwkAtHyEJRW3FqZRiK4lmZMtIMoEa+O/bkpzYCc6wnPZAsK1uqfu9p+4OtrfR8d3l33t/fjlAGEmaThlBEx7lksRI8lxEJIh4qgSOFFJEKh8JguNdnrLnQ5RyNBcUPgeCPOSwKhtoO9iiScaFNUcTwRPkpDwmB/rdOVysYimJWFm3XwKpBI0qhj/1gWeUkd5zGvnkicIx+vG16juRFYfvnKYrqxlWM1iHRCAiwblqZoJHRMpGNI9db7GizZqu9Jpf9Q6uNvTlclWHYVerAbnaCb76Tq4mX5yldcSTDDBrOlJEAc6y4PF3+EeDCX6IsCJTLiiRy5jyNCZCRlyQOodRjUdCkjG4zGj2xqNcGmUMp0AOzxVpqNI5Y7nAzDoyOg4YjzA7ztkP0MHV0rtjrKp+EMs5YRkRda77n87ww4mN9PneyML6bmniXQfin9IUM7S/9wdqP2UC8AdQp8CnwIrCAUh/I+IRpIfTGJ21blGcY7ab8DxVhRpRglU0AyB8F5j4uYUKuOVjU9PiOgmd2u2CbIYl2f+8S+xZuySNM+AVRArWjtcAnSWu15AZo8oNQnEUpgHwVyizAYrGzAXTBiPpVM38/b3PetkeuMimOJWRKY6eAxsjTWOKF8da9KXmcQFO13xpfJdaLnDbhLvgVM14jPgEDZyMw2XxnSnRv1muf2PCiCL6VUPgDL0iUIOIuwjIT8kcdckUEHYdc7YIw4azYzffccLQdTw49xX+LDGFVA3eWvPoW7tfUnGIOje9PtKHTyF+iRRH5hJCrUDTHIsY6DJVYI0SaaEpdt9xShlWQLaxSz8Ix4AX3N5Q7rhHUArgasHjJE8jzeWL2dKDLxBbOA7e2WHdHR51EqG7wTGCSBWpyDd0oaCFXrARp5goTNkSJWkw06Itcerc9YPT9mW730ZzCtjnCmlqTo8R1ClGEpIqo9P3YBvQePg/Y3e3Gbpf+dnsN7rmWVyDuh+6eI6prsYCJzL0wgaNLRU1e9g78YE96unstPon50gCIbmuSdD95PKG2wa5/wk9YkZjQ5lh+rZl5f+f+LNbV2j00cwaLmtqXYIWXWSwRQtkbbQbYDW1oYJHzxz8MWRnfrVa3eJv8FS5EW+Mb1uj++5Fv90bta9bx5ft06oV/+GWPdt2y7LbrVQF7wNea5ditaDZ9obKTmZuJ5UoNmUrKqYOPe3kDAs0M/gfAMCMIUb1kMMzjTRsMobeE4PvyCrNhzYkFFQ8us67sHSWzdfzCynYcN4AJ5b0LonVF7SGVrCEPmDbcbU9Q2/fSIs0Pi3GoNwvo3c2WN6ft7vtMslmeFRrdtM9bXfR8T9obcIY0Ri1eif1euSchQ3yRCLg6q8un59ihTs4+kFUOAiHX2udavcHyKvGMSfymqurshZAvoXa5fZB7b50Erq/mYjWagEG4if0EaYLKrUslvNJ0ZItUdI2PnP7YfTV1dw0PjTOwUmbMz6lkVYajBmCx3lE3siEz2VzMHB0P3L8muY49GHxbmVtVezawFbWX9uYKvHGZL0QaUuQneOXmA+HK1PJwGLgT2DiTXFChnpA0Wl4kNRq0VuYeIfFQNOsDiPhsltUGxU8e0fwtt6u4Ht1aBmbzrfOaOKXR26h12rYEzNH1QC8EbR3oTIJ18nPJu9pEUImF9e9drePLq77Ny93ndMWDAArU/9LMRWcdW+uVlc8aM/UZqK1+S9bKQNYng0AAA=='}
)
# Verify all embedded payload hashes and all collision checks before making ANY writes.
$planned=New-Object 'System.Collections.Generic.List[object]'
foreach($f in $files){
 $blob=[Convert]::FromBase64String($f.Data)
 $input=New-Object System.IO.MemoryStream(,$blob)
 $gzip=New-Object System.IO.Compression.GZipStream($input,[IO.Compression.CompressionMode]::Decompress)
 $output=New-Object System.IO.MemoryStream
 try {$gzip.CopyTo($output);$bytes=$output.ToArray()} finally {$gzip.Dispose();$input.Dispose();$output.Dispose()}
 $sha=[Security.Cryptography.SHA256]::Create()
 try {$actual=[BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-','')} finally {$sha.Dispose()}
 if($actual -ne $f.Sha){throw ('BULK198 payload checksum mismatch: '+$f.Path)}
 $dest=Join-Path $root $f.Path
 if([IO.File]::Exists($dest)){throw ('BULK198 collision; no files changed: '+$f.Path)}
 $planned.Add(@{Path=$dest;Bytes=[byte[]]$bytes})
}
$originalOne=[IO.File]::ReadAllBytes((Join-Path $root $compact))
$originalTwo=[IO.File]::ReadAllBytes((Join-Path $root $detail))
$created=New-Object 'System.Collections.Generic.List[string]'
$mutated=$false
try {
 foreach($file in $planned){
  if([IO.File]::Exists($file.Path)){throw ('BULK198 collision during install: '+$file.Path)}
  [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($file.Path))
  [IO.File]::WriteAllBytes($file.Path,[byte[]]$file.Bytes)
  $created.Add($file.Path)
 }
 # Ensure no other process updated the two GET files since preflight.
 if([Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $root $compact))) -ne [Convert]::ToBase64String($originalOne)){throw 'BULK198 compact FAQ root changed during install.'}
 if([Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $root $detail))) -ne [Convert]::ToBase64String($originalTwo)){throw 'BULK198 compact FAQ detail changed during install.'}
 $mutated=$true
 [IO.File]::WriteAllText((Join-Path $root $compact),$oneNew,$utf8)
 [IO.File]::WriteAllText((Join-Path $root $detail),$twoNew,$utf8)
 Push-Location -LiteralPath $root
 try {
  & node --test 'scripts/bulk198-legacy-compatibility.test.mjs'
  if($LASTEXITCODE -ne 0){throw 'BULK198 contract test failed; rollback.'}
  & node 'scripts/bulk196-inventory.mjs'
  if($LASTEXITCODE -ne 0){throw 'BULK198 inventory runner failed; rollback.'}
  $repPath=Join-Path $root 'migration/reports/bulk196-full-method-coverage.json'
  $report=Get-Content -LiteralPath $repPath -Raw | ConvertFrom-Json
  if($report.counts.express_registrations -ne 516 -or $report.counts.no_native_method -ne 0 -or $report.counts.proxy_or_incomplete -ne 0){throw 'BULK198 coverage is not 516/516; rollback.'}
 }finally{Pop-Location}
 Write-Host 'BULK198 applied: five legacy-path gaps filled; previous completed modules not modified.' -ForegroundColor Green
 Write-Host 'BULK198 structural method coverage: 516/516 (NOT full Express behavior parity).'
 Write-Host 'Next: npm run build; npm run dev and safe GET-only checks; then review Git diff before push.'
} catch {
 if($mutated){
  [IO.File]::WriteAllBytes((Join-Path $root $compact),[byte[]]$originalOne)
  [IO.File]::WriteAllBytes((Join-Path $root $detail),[byte[]]$originalTwo)
 }
 foreach($p in $created){if([IO.File]::Exists($p)){[IO.File]::Delete($p)}}
 throw
}
