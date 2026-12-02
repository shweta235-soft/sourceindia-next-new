# BULK194 admin circular history local-data fix: append-only targeted replacement.
# Does not edit the Express/React source, schema, data, or existing newsletter SQL.
param([string]$Project='E:\nextjs\sourceindia-next-new')
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$adminRel='src/app/admin/circular-data/route.ts'
$helperRel='src/lib/localBulk146NewsletterHistories.ts'
$testRel='scripts/bulk194-admin-circular-history-local.test.mjs'
$adminPath=Join-Path $Project $adminRel
$helperPath=Join-Path $Project $helperRel
$testPath=Join-Path $Project $testRel
if(-not (Test-Path -LiteralPath (Join-Path $Project '.git') -PathType Container)){throw "Not a git repo: $Project"}
if(-not (Test-Path -LiteralPath $adminPath -PathType Leaf)){throw "Missing $adminRel; no files modified"}
if(-not (Test-Path -LiteralPath $helperPath -PathType Leaf)){throw "Missing $helperRel; no files modified"}
if(Test-Path -LiteralPath $testPath){throw "BULK194 test file already exists; no files modified"}
$utf8=New-Object System.Text.UTF8Encoding($false)
$helper=[System.IO.File]::ReadAllText($helperPath,[System.Text.Encoding]::UTF8)
if(-not $helper.Contains('export async function newsletterHistoriesServerSide(')){throw 'Local SQL helper changed; no files modified'}
$before=[System.IO.File]::ReadAllText($adminPath,[System.Text.Encoding]::UTF8)
$guard='readAdminSession(request.cookies.get(adminSessionCookie)?.value)'
if(-not $before.Contains($guard)){throw 'Expected admin session guard missing; no files modified'}
$oldImport=@'
import { type NextRequest, NextResponse } from "next/server";
'@
$newImport=@'
import { NextRequest, NextResponse } from "next/server";
import { newsletterHistoriesServerSide } from "@/lib/localBulk146NewsletterHistories";
'@
$old=@'
const result = record(await read(`${history ? "newsletter_histories" : "newsletters"}/server-side?${query}`));
'@
$new=@'
const responseData = history
      ? await (async () => {
          // Admin session is checked above. Read from the local DB directly;
          // do NOT route through the public /v2/api URL (whose cookie scope differs).
          const localUrl = new URL("/v2/api/newsletter_histories/server-side", request.url);
          localUrl.search = query.toString();
          const response = await newsletterHistoriesServerSide(new NextRequest(localUrl));
          if (!response.ok) throw new Error(`Local newsletter history query failed: ${response.status}`);
          return response.json();
        })()
      : await read(`newsletters/server-side?${query}`);
    const result = record(responseData);
'@
if(($before.Split([string[]]@($old),[System.StringSplitOptions]::None).Count -ne 2) -or ($before.Split([string[]]@($oldImport),[System.StringSplitOptions]::None).Count -ne 2)){
 throw 'Admin circular source differs from audited anchor or already patched; no files modified'
}
if($before.Contains('newsletterHistoriesServerSide')){throw 'Already has native history helper; no files modified'}
$after=$before.Replace($oldImport,$newImport).Replace($old,$new)
if($before.Contains("`r`n")){$after=$after.Replace("`r`n","`n").Replace("`n","`r`n")}
$testBytes=[System.Convert]::FromBase64String('aW1wb3J0IHRlc3QgZnJvbSAnbm9kZTp0ZXN0JzsKaW1wb3J0IGFzc2VydCBmcm9tICdub2RlOmFzc2VydC9zdHJpY3QnOwppbXBvcnQge3JlYWRGaWxlU3luY30gZnJvbSAnbm9kZTpmcyc7Cgpjb25zdCBzcmM9cmVhZEZpbGVTeW5jKCdzcmMvYXBwL2FkbWluL2NpcmN1bGFyLWRhdGEvcm91dGUudHMnLCd1dGY4Jyk7CmNvbnN0IGhlbHBlcj1yZWFkRmlsZVN5bmMoJ3NyYy9saWIvbG9jYWxCdWxrMTQ2TmV3c2xldHRlckhpc3Rvcmllcy50cycsJ3V0ZjgnKTsKCnRlc3QoJ0JVTEsxOTQgYWRtaW4gY2lyY3VsYXIgcm91dGUgdmFsaWRhdGVzIHNlc3Npb24gYmVmb3JlIGFjdGlvbiBkaXNwYXRjaCcsKCk9PnsKIGFzc2VydC5tYXRjaChzcmMsL3JlYWRBZG1pblNlc3Npb25cKHJlcXVlc3RcLmNvb2tpZXNcLmdldFwoYWRtaW5TZXNzaW9uQ29va2llXClcP1wudmFsdWVcKS8pOwogYXNzZXJ0Lm1hdGNoKHNyYywvcmV0dXJuIGpzb25cKFx7IG1lc3NhZ2U6ICJQbGVhc2Ugc2lnbiBpbiBhZ2FpbiB0byB2aWV3IGVtYWlsIGNpcmN1bGFyc1wuIiBcfSwgNDAxXCkvKTsKIGFzc2VydC5vayhzcmMuaW5kZXhPZigncmVhZEFkbWluU2Vzc2lvbignKTxzcmMuaW5kZXhPZignY29uc3QgYWN0aW9uID0gcGFyYW1zLmdldCgiYWN0aW9uIiknKSk7Cn0pOwp0ZXN0KCdCVUxLMTk0IGhpc3RvcnkgcmVhZHMgbG9jYWwgbmF0aXZlIGhlbHBlciB3aXRob3V0IHVuYXV0aGVudGljYXRlZCBwcm94eSBmZXRjaCcsKCk9PnsKIGFzc2VydC5tYXRjaChzcmMsL2ltcG9ydCBceyBuZXdzbGV0dGVySGlzdG9yaWVzU2VydmVyU2lkZSBcfSBmcm9tICJAXC9saWJcL2xvY2FsQnVsazE0Nk5ld3NsZXR0ZXJIaXN0b3JpZXMiLyk7CiBhc3NlcnQubWF0Y2goc3JjLC9uZXdzbGV0dGVySGlzdG9yaWVzU2VydmVyU2lkZVwobmV3IE5leHRSZXF1ZXN0XChsb2NhbFVybFwpXCkvKTsKIGFzc2VydC5tYXRjaChzcmMsL2xvY2FsVXJsXC5zZWFyY2ggPSBxdWVyeVwudG9TdHJpbmdcKFwpLyk7CiBhc3NlcnQubWF0Y2goc3JjLC9pZiBcKGhpc3RvcnlcKSBxdWVyeVwuc2V0XCgibmV3c0xhdHRlcl9pZCIsIGlkXCkvKTsKIGFzc2VydC5kb2VzTm90TWF0Y2goc3JjLC9yZWFkXChgXCRce2hpc3RvcnkgXD8gIm5ld3NsZXR0ZXJfaGlzdG9yaWVzIiA6ICJuZXdzbGV0dGVycyJcfVwvc2VydmVyLXNpZGVcP1wkXHtxdWVyeVx9YFwpLyk7CiBhc3NlcnQubWF0Y2goaGVscGVyLC9leHBvcnQgYXN5bmMgZnVuY3Rpb24gbmV3c2xldHRlckhpc3Rvcmllc1NlcnZlclNpZGVcKC8pOwp9KTsKdGVzdCgnQlVMSzE5NCBrZWVwcyBsaXN0IGRldGFpbCBjb3VudHMgYW5kIFVJIHJlc3BvbnNlIGNvbnRyYWN0JywoKT0+ewogZm9yIChjb25zdCB2YWx1ZSBvZiBbJ2FjdGlvbiA9PT0gImRldGFpbCInLCdhY3Rpb24gPT09ICJjb3VudHMiJywnYWN0aW9uID09PSAidXNlci10eXBlcyInLCdhY3Rpb24gIT09ICJsaXN0IiAmJiBhY3Rpb24gIT09ICJoaXN0b3J5IicsJ2hpc3RvcnlGaWVsZHMnLCdmaWx0ZXJlZFJlY29yZHMnLCd0b3RhbFJlY29yZHMnXSkgYXNzZXJ0Lm9rKHNyYy5pbmNsdWRlcyh2YWx1ZSksdmFsdWUpOwogYXNzZXJ0Lm1hdGNoKHNyYywvYXdhaXQgcmVhZFwoYG5ld3NsZXR0ZXJzXC9zZXJ2ZXItc2lkZVw/XCRce3F1ZXJ5XH1gXCkvKTsKfSk7Cg==')
$sha=[System.Security.Cryptography.SHA256]::Create()
try{$got=[System.BitConverter]::ToString($sha.ComputeHash($testBytes)).Replace('-','')}finally{$sha.Dispose()}
if($got -ne '0EA10BD81ED853309A12920683389D57BCCC8DC6BF77DF18F0E9F9C588B75ED0'){throw 'Contract test checksum failure; no files modified'}
$testExisted=$false
$changed=$false
try{
 [System.IO.File]::WriteAllText($adminPath,$after,$utf8);$changed=$true
 [System.IO.File]::WriteAllBytes($testPath,$testBytes)
 Write-Host 'BULK194: admin circular history now calls local DB helper after admin session validation.'
 Write-Host 'Preserved: circular detail/counts/list, UI response mapping, existing SQL and DB schema.'
 Write-Host 'Run: node --test scripts/bulk194-admin-circular-history-local.test.mjs'
 Write-Host 'Run: npm run build'
 Write-Host 'Then test circular ID 14 history in signed-in /admin/email_circular UI.'
}catch{
 if($changed){[System.IO.File]::WriteAllText($adminPath,$before,$utf8)}
 if(Test-Path -LiteralPath $testPath){Remove-Item -LiteralPath $testPath -Force}
 throw
}
