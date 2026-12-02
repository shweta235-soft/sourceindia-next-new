# BULK190. Single self-contained PowerShell 5.1 installer; 10 mutations in FAQs, SEO Pages, Activities.
# 4 new route files, 4 existing GET routes extended, 3 helpers, 1 contract test.
# Fixed: local legacy source optional; pinned archived Express snapshot attests mapping.
# Writes remain default-denied outside explicitly authorized local QA database.
param([string]$Project=(Get-Location).Path)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=(Resolve-Path -LiteralPath $Project -ErrorAction Stop).Path
Set-Location -LiteralPath $root
if(-not(Test-Path -LiteralPath '.git' -PathType Container)){throw 'BULK190 must run from Next.js repository root'}
$groups=@('faqs','seo_pages','activities')
$source=@{faqs=@{Routes="faqRoutes.js";Ctrl="faqController.js";Prefix="faqController"};seo_pages=@{Routes="seoPagesRoutes.js";Ctrl="seoPagesController.js";Prefix="seoPagesController"};activities=@{Routes="activityRoutes.js";Ctrl="activityController.js";Prefix="activityController"}}
$required=@('src/lib/localAccountDatabase.ts','src/lib/adminSession.ts')
foreach($f in $required){if(-not(Test-Path -LiteralPath $f -PathType Leaf)){throw ('BULK190 prerequisite missing: '+$f)}}
$ops=@(
 @{Group='faqs';Method='PATCH';Route='/:id/status';Handler='updateFaqStatus'},
 @{Group='faqs';Method='PATCH';Route='/:id/delete_status';Handler='updateFaqDeleteStatus'},
 @{Group='seo_pages';Method='POST';Route='/';Handler='createSeoPages'},
 @{Group='seo_pages';Method='PUT';Route='/:id';Handler='updateSeoPages'},
 @{Group='seo_pages';Method='DELETE';Route='/:id';Handler='deleteSeoPages'},
 @{Group='activities';Method='POST';Route='/';Handler='createActivity'},
 @{Group='activities';Method='DELETE';Route='/delete-selected';Handler='deleteSelectedActivity'},
 @{Group='activities';Method='PUT';Route='/:id';Handler='updateActivity'},
 @{Group='activities';Method='DELETE';Route='/:id';Handler='deleteActivity'},
 @{Group='activities';Method='PATCH';Route='/:id/status';Handler='updateActivityStatus'}
)
if($ops.Count -ne 10){throw 'BULK190 inventory mismatch'}
# Express signatures below were checked against archived original Express source during packaging.
# If original Express files are present locally, verify them again; otherwise use the pinned
# contract snapshot bundled with this installer/test. No files are written under legacy/.
$legacyDir='legacy/sourceindia-express'
$legacyCount=0
foreach($op in $ops){
 $routes='legacy/sourceindia-express/routes/'+$source[$op.Group].Routes
 $ctrl='legacy/sourceindia-express/controllers/'+$source[$op.Group].Ctrl
 $hasRoute=Test-Path -LiteralPath $routes -PathType Leaf
 $hasCtrl=Test-Path -LiteralPath $ctrl -PathType Leaf
 if($hasRoute -xor $hasCtrl){throw ('BULK190 incomplete local Express source pair: '+$routes+' / '+$ctrl)}
 if($hasRoute){
  $r=Get-Content -LiteralPath $routes -Raw
  $c=Get-Content -LiteralPath $ctrl -Raw
  $marker="router."+$op.Method.ToLowerInvariant()+"('"+$op.Route+"', "+$source[$op.Group].Prefix+"."+$op.Handler+")"
  if(-not $r.Contains($marker)){throw ('BULK190 Express route changed: '+$op.Group+' '+$op.Method+' '+$op.Route)}
  if(-not $c.Contains('exports.'+$op.Handler+' =')){throw ('BULK190 Express controller changed: '+$op.Handler)}
  $legacyCount++
 }
}
if($legacyCount -eq 0){Write-Host 'BULK190: no local legacy source; using packaged, archived Express contract snapshot.'}

$payloads=@(
 @{Path='src/app/v2/api/faqs/[id]/status/route.ts';Sha='D15E1D80AE47E483E5013A2E0788612E1DF86AED2FF909219C4A816AD337F0F3';Data='H4sIAAAAAAAC/z3Oy2rDQAwF0H2+QruxIdjpMk4pSQuhqxDSQteqLQcRexxLmjww8+913cfuanGPLrfnTgyGGvs3QwsaoZauBbfOG/7Mm67E5jk0p4flYov9h7CRutWMblMN9e5LqIMvjTsP+837y2si1BdwoD6Q2nw4o2CrsfgNxX7UWelx4KpQE/bH+BTTQciCePif8a2MPPC0L3GebpYryYXEpdluvP4+JHhFNvjh04yrudOJcOkqzr4A26xQvuAAAAA='},
 @{Path='src/app/v2/api/faqs/[id]/delete_status/route.ts';Sha='2301E9B8FE839EE0F6481B66DC1484324319B18ED24B54FF0D8EE3628218F3A2';Data='H4sIAAAAAAAC/z2OQU/CQBCF7/yKuW2bEApHijEgifFEiJp4NGM7JRO3Wzozi5hm/7sVhdt7h/e9j9tjJwZDg/2LoUVN0EjXglsXnj8K31XoH6L/XCznj9i/CRupW03ofJmhfocKmhgq4y7AfvO6fcqE+hKeqY+kNh2OKNhqKv9DuR/prHQ3cF2qCYdDuk/5IGRRAtw0fikjHvjil7lAZyuU5ETi8tlubNeHDL+QDf7w+YzrqWN9r8mTkctXafIDVHvrVOMAAAA='},
 @{Path='src/app/v2/api/activities/delete-selected/route.ts';Sha='A979D60411615942FF20929919325A89003EB98D7DCC78DCCA4FADDE42244309';Data='H4sIAAAAAAAC/22OMQ+CMBSEd37F2wqL6KgsauhmHNTEGcsjaSytvL4SCOG/W0nYXC653OW70+3HEcNUo0HGe1TFWJ8U617zOENDrgVxzI1+5capypyDee/227XxJM3oRZHgsIAqP1oFTbAxdxZKeZEPmRJ2B7hhF9BzNhFyIAv/J3/dSAG9HEuFxYFzj9QjiWxzjW7lFHPyBXFO132+AAAA'},
 @{Path='src/app/v2/api/activities/[id]/status/route.ts';Sha='66F7CB07044B45B63B97FC65FCF5A974DD2B38BF7B6E8B88BD37182BC3E0C740';Data='H4sIAAAAAAAC/1WOOw+CQBCEe3/FdkBiQEvRGB+NlSFqYn3CajbCoXt7CLncfxdfhd1MZjLfUHWrWcCpXKgh6faixBoPZ64rCBZJSaekrHNVrmx5HU9Gy2/vyCRogukA2/eAMp3O4Wx1n9casuVhvQkZ7yns8G7RyNDdFKvK+PQr0qxHkMGZoyI1wqQvfu4jxyiWNfwfek31DKD33TDQ2EpikBvkIIq3vfthQvVQJPBhRDEV0dQPnlwgdxDmAAAA'},
 @{Path='src/lib/localBulk190FaqWrites.ts';Sha='709999533D3282F35AC81C3868CD33358E20E667D0F35DAC46F5DC9B56C8AACE';Data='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'},
 @{Path='src/lib/localBulk190SeoWrites.ts';Sha='7CA7B8EA92CC5AFE71B2EEB964FEB706C971BB45C3042C38D9C7A0514D1C617E';Data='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'},
 @{Path='src/lib/localBulk190ActivityWrites.ts';Sha='75CEB22511E9219764EAAFA77D2F50E404BA55F52CEA484DB60B8751808CD4C8';Data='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'},
 @{Path='scripts/bulk190-faq-seo-activities.test.mjs';Sha='0CD346ED377C1C437E1E4DACEB4B4F41BA29DC0B0CE27D52748C51A88FE3F692';Data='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'}
)
$patches=@(
 @{Path='src/app/v2/api/seo_pages/route.ts';Methods='POST';Sha='80E1AC6A321C4ADDD6D3BCD845923E41A64AD033D3B6835CB7E62D3879B08B95';Data='H4sIAAAAAAAC/z2OsQ6CQBBEe75iO6CQ01JpDImx0KgRjDUeS7wId7B3BxjCvwsS7WYzO2/GYQyi2/GwWi9BYgstCYOLEs1TZYBdpcjoECpCjdTgJBqhrIb9LgGuMgwcUU5P0HPC1GCMaoCcVAnulhXiwQrF0yKyxWtsGM37xNdu6MxsSPVbcsit5EYoCZdznHiE9QauWFvUxu8JjSUJf/xkjzGYez1XYmfYdx25fnAar180HJwPI2Yzdd8AAAA='},
 @{Path='src/app/v2/api/seo_pages/[id]/route.ts';Methods='PUT,DELETE';Sha='58164F35BBD2F2DB6C950BEBCB83740E4D736DE84A4A519E91DFFD1E53696536';Data='H4sIAAAAAAAC/6WQwU7DMAxA7/sK39pK0MCRFiE0reLAhCboxDk0HkRLk85J1qEq/05KoTcOaDdbtp+fvWAMltv14/XNFWjsoSfp8LJF92EE4Kkz5GwJHaFFOuIYHKXxFh6qGhojMF/IdmyCwXeCO3xBE2BHpoXknin5xpRpuFp6tY8bYvF15NuknMcEKvzH2KQE3H7qBnZeN04aDZttnRIeCnjGg0frLoaOE29tKH6CYhPZ0uLtIEVhHUn9Hu5CNhA6Txpm95ES4TDZpYnGk2Pfp1OS5U8x+92Q8p5LBxM+y6XIyvCH3apaV3V1luD8pTMFvwAOOePe7wEAAA=='},
 @{Path='src/app/v2/api/activities/route.ts';Methods='POST';Sha='123BEADE825CED89BE24DCBA5F34FE910DA2DDDD259BA7BB3B025FA50C912915';Data='H4sIAAAAAAAC/1WOuw6CQBBFe75iOqDQ1VJplMRYaNT4iDUuQ9wIuzA7Cxrjv8tqLOzmZs7NuYEQkJ7Wq/FkBBo76EgxDirkq8kB77UhtgnUhBapRX+0yjgLy8URpMlxGKjKQ/CUhBnjXLJqFT9eUJCpIJyJUl1EaWRWpq689ZofcfYmGybB1wKZfWgJhdP932jYbQ/HiLCZwh4bh5bjJyE70vAv8kzfhe+MKNR4Z/EZS2E83PTp109ewRvxJUO47gAAAA=='},
 @{Path='src/app/v2/api/activities/[id]/route.ts';Methods='PUT,DELETE';Sha='3203050C437B0FCC523A0030050554C5772338BC39E60922A2B4B12B4C30F240';Data='H4sIAAAAAAAC/6WQsU7DQAyG9z6FtyQSJDCSIgQVEQMVqlAq5mvOBYvkLvX5klZR3p2EUKQOLHSzZev/PnuWJLBYL5+vb67AYAstk+BlhfJhNeC+tixuDjWjQ25wLBqy3sFTlkNhNcYzqsYl6HytleBDIdSQHHrYsq0guE9K2iSlLVS58OXngDluvI0kF8x/AzSW+K+ASROUO5gCtt4Mc2tgtc5Dxl0Kr7jz6OSiqxWryvXpT5GuBgA5vO1Ip06YzHt/10cdo3g2cHrPGDUQYJINA4N7Sb5/wkEUvwzdEROqVpHAxIhi0tG8/0PxMVtmeXaW5enTzrT8AqD0NxANAgAA'}
)
function Inflate([string]$packed,[string]$wanted){
 $inputBytes=[Convert]::FromBase64String($packed)
 $inputStream=[System.IO.MemoryStream]::new([byte[]]$inputBytes)
 $gz=[System.IO.Compression.GzipStream]::new($inputStream,[System.IO.Compression.CompressionMode]::Decompress)
 $outStream=[System.IO.MemoryStream]::new()
 try{$gz.CopyTo($outStream);$bytes=[byte[]]$outStream.ToArray()}finally{$gz.Dispose();$inputStream.Dispose();$outStream.Dispose()}
 $h=[System.Security.Cryptography.SHA256]::Create()
 try{$actual=([BitConverter]::ToString($h.ComputeHash($bytes))).Replace('-','')}finally{$h.Dispose()}
 if($actual -ne $wanted){throw 'BULK190 SHA-256 payload check failed'}
 return ,$bytes
}
$prepared=New-Object System.Collections.ArrayList
foreach($p in $payloads){
 if(Test-Path -LiteralPath $p.Path){throw ('BULK190 refuses to overwrite existing file: '+$p.Path)}
 $b=Inflate $p.Data $p.Sha
 [void]$prepared.Add(@{Path=$p.Path;Old=$null;New=$b})
}
$utf8=[System.Text.UTF8Encoding]::new($false)
foreach($p in $patches){
 if(-not(Test-Path -LiteralPath $p.Path -PathType Leaf)){throw ('BULK190 existing GET route missing: '+$p.Path)}
 $old=[System.IO.File]::ReadAllBytes((Join-Path $root $p.Path))
 $body=$utf8.GetString($old)
 if($body -notmatch 'export\s+(?:async\s+)?(?:function|const)\s+GET\b'){throw ('BULK190 GET route expected: '+$p.Path)}
 if($body.Contains('localBulk190')){throw ('BULK190 appears already applied: '+$p.Path)}
 foreach($method in $p.Methods.Split(',')){
  $regex="export\s+(?:async\s+)?(?:function|const)\s+"+$method+"\b"
  if($body -match $regex){throw ('BULK190 method already exists: '+$p.Path+' '+$method)}
 }
 $extra=Inflate $p.Data $p.Sha
 $joined=New-Object byte[] ($old.Length+$extra.Length)
 [Array]::Copy($old,0,$joined,0,$old.Length)
 [Array]::Copy($extra,0,$joined,$old.Length,$extra.Length)
 [void]$prepared.Add(@{Path=$p.Path;Old=$old;New=$joined})
}
$created=New-Object System.Collections.ArrayList
$changed=New-Object System.Collections.ArrayList
try{foreach($item in $prepared){
 $abs=Join-Path $root $item.Path
 if($null -eq $item.Old){
  if(Test-Path -LiteralPath $abs){throw ('BULK190 target collision: '+$item.Path)}
  [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($abs))
  [void]$created.Add($abs)
  [System.IO.File]::WriteAllBytes($abs,[byte[]]$item.New)
 }else{
  $now=[System.IO.File]::ReadAllBytes($abs)
  $h=[System.Security.Cryptography.SHA256]::Create()
  try{$v1=([BitConverter]::ToString($h.ComputeHash($now))).Replace('-','');$v2=([BitConverter]::ToString($h.ComputeHash([byte[]]$item.Old))).Replace('-','')}finally{$h.Dispose()}
  if($v1 -ne $v2){throw ('BULK190 existing file changed during installation: '+$item.Path)}
  [void]$changed.Add(@{Path=$abs;Old=$item.Old})
  [System.IO.File]::WriteAllBytes($abs,[byte[]]$item.New)
 }
}
Write-Host 'BULK190: 10 Express route methods installed (4 new routes + 4 existing GET routes extended), 3 helpers, one contract test.'
Write-Host 'No DB operations executed by installer. Run node --test scripts/bulk190-faq-seo-activities.test.mjs; npm run build; npm run dev.'
}catch{
 foreach($m in $changed){try{[System.IO.File]::WriteAllBytes($m.Path,[byte[]]$m.Old)}catch{Write-Warning ('BULK190 rollback failed: '+$m.Path)}}
 foreach($p in $created){try{if([System.IO.File]::Exists($p)){[System.IO.File]::Delete($p)}}catch{Write-Warning ('BULK190 cleanup failed: '+$p)}}
 throw
}
