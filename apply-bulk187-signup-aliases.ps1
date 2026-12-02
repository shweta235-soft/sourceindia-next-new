# BULK187: Signup Part 3 - 11 exact alias operations + one fast node:test contract file.
# No ZIP, no compare/check files, no existing-file overwrites, no source/database mutation.
# Alias route.ts files are copied byte-for-byte from the already verified native Users wrappers.
param([string]$Project=(Get-Location).Path)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$rootPath=(Resolve-Path -LiteralPath $Project -ErrorAction Stop).Path
Set-Location -LiteralPath $rootPath
if(-not(Test-Path -LiteralPath '.git' -PathType Container)){throw 'BULK187: Run from Next.js repository root'}
$branch=(git branch --show-current | Out-String).Trim()
if($LASTEXITCODE -ne 0 -or $branch -ne 'master'){throw 'BULK187 requires Git master branch'}
$required=@('legacy/sourceindia-express/routes/usersRoutes.js','legacy/sourceindia-express/controllers/usersController.js','src/lib/localBulk182Users.ts','src/lib/localBulk184Users.ts')
foreach($f in $required){if(-not(Test-Path -LiteralPath $f -PathType Leaf)){throw ('BULK187 prerequisite missing: '+$f)}}
$routes=Get-Content -LiteralPath 'legacy/sourceindia-express/routes/usersRoutes.js' -Raw
$ctrl=Get-Content -LiteralPath 'legacy/sourceindia-express/controllers/usersController.js' -Raw
$ops=@(
 @{Tail='countries';Method='GET';Handler='getCountries';Call='bulk182Users(req,''countries'')';Helper='localBulk182Users'},
 @{Tail='states';Method='GET';Handler='getStates';Call='bulk182Users(req,''states'')';Helper='localBulk182Users'},
 @{Tail='cities';Method='GET';Handler='getCities';Call='bulk182Users(req,''cities'')';Helper='localBulk182Users'},
 @{Tail='forgot-password';Method='POST';Handler='forgotPassword';Call='bulk184UserPost(req,''forgot-password'')';Helper='localBulk184Users'},
 @{Tail='[id]/status';Method='PATCH';Handler='updateUsersStatus';Call='bulk184UserPatch(req,id)';Helper='localBulk184Users'},
 @{Tail='insert-from-company';Method='GET';Handler='insertFromCompany';Call='bulk184UserSyncGet(req)';Helper='localBulk184Users'},
 @{Tail='product-category';Method='GET';Handler='getProductcategory';Call='bulk184ProductCategoryGet(req)';Helper='localBulk184Users'},
 @{Tail='product-category/[userId]';Method='GET';Handler='getProductcategory';Call='bulk184ProductCategoryGet(req,userId)';Helper='localBulk184Users'},
 @{Tail='verify-forgot-otp';Method='POST';Handler='verifyForgotOtp';Call='bulk184UserPost(req,''verify-forgot-otp'')';Helper='localBulk184Users'},
 @{Tail='reset-password';Method='POST';Handler='resetPassword';Call='bulk184UserPost(req,''reset-password'')';Helper='localBulk184Users'},
 @{Tail='resend-otp';Method='POST';Handler='resendOtp';Call='bulk184UserPost(req,''resend-otp'')';Helper='localBulk184Users'}
)
if($ops.Count -ne 11){throw 'BULK187 route inventory count changed'}
$testPath='scripts/bulk187-signup-aliases.test.mjs'
$prepared=New-Object System.Collections.ArrayList
foreach($op in $ops){
 $tail=$op.Tail
 $originalTail=($tail -replace "\[id\]",":id" -replace "\[userId\]",":userId")
 $originalRoute="/$originalTail"
 $source="src/app/v2/api/users/$tail/route.ts"
 $target="src/app/v2/api/signup/$tail/route.ts"
 if(-not(Test-Path -LiteralPath $source -PathType Leaf)){throw ('BULK187 native Users handler missing: '+$source)}
 if(Test-Path -LiteralPath $target){throw ('BULK187 refuses to overwrite: '+$target)}
 $pattern='router\.'+$op.Method.ToLowerInvariant()+'\(\s*[''"]'+[regex]::Escape($originalRoute)+'[''"]'
 if($routes -notmatch $pattern){throw ('BULK187 Express registration missing: '+$op.Method+' '+$originalRoute)}
 if(-not $ctrl.Contains('exports.'+$op.Handler+' =')){throw ('BULK187 Express controller signature changed: '+$op.Handler)}
 $bytes=[System.IO.File]::ReadAllBytes((Join-Path $rootPath $source))
 $src=[System.Text.Encoding]::UTF8.GetString($bytes)
 if($src -notmatch ('export async function '+$op.Method+'\s*\(') -or -not $src.Contains($op.Call)){throw ('BULK187 Users native dispatch mismatch: '+$source)}
 if(-not $src.Contains('@/lib/'+$op.Helper) -or $src -match 'legacyExpressBridgeRequest|NOT_IMPLEMENTED|\b501\b|TODO'){throw ('BULK187 unsafe Users wrapper: '+$source)}
 [void]$prepared.Add(@{Path=$target;Bytes=[byte[]]$bytes})
}
if(Test-Path -LiteralPath $testPath){throw ('BULK187 refuses to overwrite: '+$testPath)}
# One embedded contract test; SHA-256 verified before writing any file.
$testData='aW1wb3J0IHRlc3QgZnJvbSAnbm9kZTp0ZXN0JzsKaW1wb3J0IGFzc2VydCBmcm9tICdub2RlOmFzc2VydC9zdHJpY3QnOwppbXBvcnQgeyBleGlzdHNTeW5jLCByZWFkRmlsZVN5bmMgfSBmcm9tICdub2RlOmZzJzsKaW1wb3J0IHsgam9pbiB9IGZyb20gJ25vZGU6cGF0aCc7Cgpjb25zdCBwYXRoID0gKG5hbWUpID0+IGpvaW4ocHJvY2Vzcy5jd2QoKSwgbmFtZSk7CmNvbnN0IHJlYWQgPSAobmFtZSkgPT4gcmVhZEZpbGVTeW5jKHBhdGgobmFtZSksICd1dGY4Jyk7CmNvbnN0IG9wZXJhdGlvbnMgPSBbCiAgWyJjb3VudHJpZXMiLCAiR0VUIiwgImdldENvdW50cmllcyIsICJidWxrMTgyVXNlcnMocmVxLCdjb3VudHJpZXMnKSIsICJsb2NhbEJ1bGsxODJVc2VycyJdLAogIFsic3RhdGVzIiwgIkdFVCIsICJnZXRTdGF0ZXMiLCAiYnVsazE4MlVzZXJzKHJlcSwnc3RhdGVzJykiLCAibG9jYWxCdWxrMTgyVXNlcnMiXSwKICBbImNpdGllcyIsICJHRVQiLCAiZ2V0Q2l0aWVzIiwgImJ1bGsxODJVc2VycyhyZXEsJ2NpdGllcycpIiwgImxvY2FsQnVsazE4MlVzZXJzIl0sCiAgWyJmb3Jnb3QtcGFzc3dvcmQiLCAiUE9TVCIsICJmb3Jnb3RQYXNzd29yZCIsICJidWxrMTg0VXNlclBvc3QocmVxLCdmb3Jnb3QtcGFzc3dvcmQnKSIsICJsb2NhbEJ1bGsxODRVc2VycyJdLAogIFsiW2lkXS9zdGF0dXMiLCAiUEFUQ0giLCAidXBkYXRlVXNlcnNTdGF0dXMiLCAiYnVsazE4NFVzZXJQYXRjaChyZXEsaWQpIiwgImxvY2FsQnVsazE4NFVzZXJzIl0sCiAgWyJpbnNlcnQtZnJvbS1jb21wYW55IiwgIkdFVCIsICJpbnNlcnRGcm9tQ29tcGFueSIsICJidWxrMTg0VXNlclN5bmNHZXQocmVxKSIsICJsb2NhbEJ1bGsxODRVc2VycyJdLAogIFsicHJvZHVjdC1jYXRlZ29yeSIsICJHRVQiLCAiZ2V0UHJvZHVjdGNhdGVnb3J5IiwgImJ1bGsxODRQcm9kdWN0Q2F0ZWdvcnlHZXQocmVxKSIsICJsb2NhbEJ1bGsxODRVc2VycyJdLAogIFsicHJvZHVjdC1jYXRlZ29yeS9bdXNlcklkXSIsICJHRVQiLCAiZ2V0UHJvZHVjdGNhdGVnb3J5IiwgImJ1bGsxODRQcm9kdWN0Q2F0ZWdvcnlHZXQocmVxLHVzZXJJZCkiLCAibG9jYWxCdWxrMTg0VXNlcnMiXSwKICBbInZlcmlmeS1mb3Jnb3Qtb3RwIiwgIlBPU1QiLCAidmVyaWZ5Rm9yZ290T3RwIiwgImJ1bGsxODRVc2VyUG9zdChyZXEsJ3ZlcmlmeS1mb3Jnb3Qtb3RwJykiLCAibG9jYWxCdWxrMTg0VXNlcnMiXSwKICBbInJlc2V0LXBhc3N3b3JkIiwgIlBPU1QiLCAicmVzZXRQYXNzd29yZCIsICJidWxrMTg0VXNlclBvc3QocmVxLCdyZXNldC1wYXNzd29yZCcpIiwgImxvY2FsQnVsazE4NFVzZXJzIl0sCiAgWyJyZXNlbmQtb3RwIiwgIlBPU1QiLCAicmVzZW5kT3RwIiwgImJ1bGsxODRVc2VyUG9zdChyZXEsJ3Jlc2VuZC1vdHAnKSIsICJsb2NhbEJ1bGsxODRVc2VycyJdCl07CmNvbnN0IGV4cHJlc3NQYXRoID0gJ2xlZ2FjeS9zb3VyY2VpbmRpYS1leHByZXNzL3JvdXRlcy91c2Vyc1JvdXRlcy5qcyc7CmNvbnN0IG9yaWdpbmFsID0gcmVhZChleHByZXNzUGF0aCk7CmNvbnN0IGNvbnRyb2xsZXIgPSByZWFkKCdsZWdhY3kvc291cmNlaW5kaWEtZXhwcmVzcy9jb250cm9sbGVycy91c2Vyc0NvbnRyb2xsZXIuanMnKTsKY29uc3Qgb3JpZ2luYWxUYWlsID0gKHRhaWwpID0+ICcvJyArIHRhaWwucmVwbGFjZUFsbCgnW2lkXScsICc6aWQnKS5yZXBsYWNlQWxsKCdbdXNlcklkXScsICc6dXNlcklkJyk7CgovLyBVc2VyIGFuZCBTaWdudXAgZGVsaWJlcmF0ZWx5IHVzZSB0aGUgc2FtZSBvcmlnaW5hbCBFeHByZXNzIHJvdXRlci4KdGVzdCgnQlVMSzE4NzogMTEgZXhhY3Qgb3JpZ2luYWwgRXhwcmVzcyBtZXRob2Qvcm91dGUgcmVnaXN0cmF0aW9ucycsICgpID0+IHsKICBhc3NlcnQuZXF1YWwob3BlcmF0aW9ucy5sZW5ndGgsIDExKTsKICBhc3NlcnQuZXF1YWwobmV3IFNldChvcGVyYXRpb25zLm1hcCgoW3QsbV0pID0+IGAke219ICR7dH1gKSkuc2l6ZSwgMTEpOwogIGZvciAoY29uc3QgW3RhaWwsIG1ldGhvZCwgaGFuZGxlcl0gb2Ygb3BlcmF0aW9ucykgewogICAgY29uc3QgcHJlZml4ID0gYHJvdXRlci4ke21ldGhvZC50b0xvd2VyQ2FzZSgpfShgOwogICAgY29uc3Qgb3JpZ2luYWxSb3V0ZSA9IG9yaWdpbmFsVGFpbCh0YWlsKTsKICAgIGNvbnN0IHByZXNlbnQgPSBvcmlnaW5hbC5zcGxpdCgnXG4nKS5zb21lKGxpbmUgPT4gbGluZS5pbmNsdWRlcyhwcmVmaXgpICYmCiAgICAgIChsaW5lLmluY2x1ZGVzKGAnJHtvcmlnaW5hbFJvdXRlfSdgKSB8fCBsaW5lLmluY2x1ZGVzKGAiJHtvcmlnaW5hbFJvdXRlfSJgKSkgJiYKICAgICAgbGluZS5pbmNsdWRlcyhgdXNlcnNDb250cm9sbGVyLiR7aGFuZGxlcn1gKSk7CiAgICBhc3NlcnQub2socHJlc2VudCwgYEV4cHJlc3Mgcm91dGUgY29udHJhY3QgY2hhbmdlZDogJHttZXRob2R9ICR7b3JpZ2luYWxSb3V0ZX1gKTsKICAgIGFzc2VydC5vayhjb250cm9sbGVyLmluY2x1ZGVzKGBleHBvcnRzLiR7aGFuZGxlcn0gPWApLCBgQ29udHJvbGxlciBtaXNzaW5nOiAke2hhbmRsZXJ9YCk7CiAgfQp9KTsKCnRlc3QoJ0JVTEsxODc6IFNpZ251cCBhbGlhc2VzIGV4YWN0bHkgbWF0Y2ggZXhpc3RpbmcgbmF0aXZlIFVzZXJzIHdyYXBwZXJzJywgKCkgPT4gewogIGZvciAoY29uc3QgW3RhaWwsIG1ldGhvZCwgLCBjYWxsLCBoZWxwZXJdIG9mIG9wZXJhdGlvbnMpIHsKICAgIGNvbnN0IHNpZ251cCA9IGBzcmMvYXBwL3YyL2FwaS9zaWdudXAvJHt0YWlsfS9yb3V0ZS50c2A7CiAgICBjb25zdCB1c2VycyA9IGBzcmMvYXBwL3YyL2FwaS91c2Vycy8ke3RhaWx9L3JvdXRlLnRzYDsKICAgIGFzc2VydC5vayhleGlzdHNTeW5jKHBhdGgoc2lnbnVwKSksIGBNaXNzaW5nICR7c2lnbnVwfWApOwogICAgYXNzZXJ0Lm9rKGV4aXN0c1N5bmMocGF0aCh1c2VycykpLCBgTWlzc2luZyAke3VzZXJzfWApOwogICAgYXNzZXJ0LmRlZXBFcXVhbChyZWFkRmlsZVN5bmMocGF0aChzaWdudXApKSwgcmVhZEZpbGVTeW5jKHBhdGgodXNlcnMpKSwgYEFsaWFzIGRyaWZ0OiAke3RhaWx9YCk7CiAgICBjb25zdCBjb2RlID0gcmVhZChzaWdudXApOwogICAgYXNzZXJ0Lm9rKGNvZGUuaW5jbHVkZXMoYGV4cG9ydCBhc3luYyBmdW5jdGlvbiAke21ldGhvZH0oYCksIGBNZXRob2QgbWlzbWF0Y2g6ICR7dGFpbH1gKTsKICAgIGFzc2VydC5vayhjb2RlLmluY2x1ZGVzKGNhbGwpLCBgRGlzcGF0Y2ggbWlzbWF0Y2g6ICR7dGFpbH1gKTsKICAgIGFzc2VydC5vayhjb2RlLmluY2x1ZGVzKGBAL2xpYi8ke2hlbHBlcn1gKSwgYE5hdGl2ZSBoZWxwZXIgbWlzc2luZzogJHt0YWlsfWApOwogICAgYXNzZXJ0Lm1hdGNoKGNvZGUsIC9leHBvcnQgY29uc3QgcnVudGltZVxzKj1ccypbJyJdbm9kZWpzWyciXS8pOwogIH0KfSk7Cgp0ZXN0KCdCVUxLMTg3OiBhbGlhc2VzIGNvbnRhaW4gbm8gU1FMLCBmYWxsYmFjayBicmlkZ2UsIHBsYWNlaG9sZGVyIG9yIGR1cGxpY2F0ZWQgYXV0aGVudGljYXRpb24nLCAoKSA9PiB7CiAgZm9yIChjb25zdCBbdGFpbF0gb2Ygb3BlcmF0aW9ucykgewogICAgY29uc3QgY29kZSA9IHJlYWQoYHNyYy9hcHAvdjIvYXBpL3NpZ251cC8ke3RhaWx9L3JvdXRlLnRzYCk7CiAgICBhc3NlcnQuZG9lc05vdE1hdGNoKGNvZGUsIC9sZWdhY3lFeHByZXNzQnJpZGdlUmVxdWVzdHxOT1RfSU1QTEVNRU5URUR8VE9ET3xcYjUwMVxifFxiU0VMRUNUXHN8XGJJTlNFUlRcc3xcYkRFTEVURVxzK0ZST018XGJVUERBVEVccy9pKTsKICB9Cn0pOwoKdGVzdCgnQlVMSzE4NzogcHJvcGVyIGRpc3RyaWJ1dGlvbjogc2l4IEdFVCwgZm91ciBQT1NULCBvbmUgUEFUQ0gnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKG9wZXJhdGlvbnMuZmlsdGVyKChbLG1dKT0+bT09PSdHRVQnKS5sZW5ndGgsIDYpOwogIGFzc2VydC5lcXVhbChvcGVyYXRpb25zLmZpbHRlcigoWyxtXSk9Pm09PT0nUE9TVCcpLmxlbmd0aCwgNCk7CiAgYXNzZXJ0LmVxdWFsKG9wZXJhdGlvbnMuZmlsdGVyKChbLG1dKT0+bT09PSdQQVRDSCcpLmxlbmd0aCwgMSk7CiAgYXNzZXJ0Lm1hdGNoKHJlYWQoJ3NyYy9hcHAvdjIvYXBpL3NpZ251cC9baWRdL3N0YXR1cy9yb3V0ZS50cycpLCAvcGFyYW1zOlByb21pc2U8XHtpZDpzdHJpbmdcfT4vKTsKICBhc3NlcnQubWF0Y2gocmVhZCgnc3JjL2FwcC92Mi9hcGkvc2lnbnVwL3Byb2R1Y3QtY2F0ZWdvcnkvW3VzZXJJZF0vcm91dGUudHMnKSwgL3BhcmFtczpQcm9taXNlPFx7dXNlcklkOnN0cmluZ1x9Pi8pOwp9KTsKCnRlc3QoJ0JVTEsxODc6IFVzZXJzIGxvY2F0aW9uIGVuZHBvaW50cyB1c2UgZXhpc3RpbmcgZmllbGQgbWFwcGluZyBhbmQgcmVhZC1vbmx5IHF1ZXJpZXMnLCAoKSA9PiB7CiAgY29uc3QgaGVscGVyID0gcmVhZCgnc3JjL2xpYi9sb2NhbEJ1bGsxODJVc2Vycy50cycpOwogIGZvciAoY29uc3Qga2V5IG9mIFsnY291bnRyaWVzJywgJ3N0YXRlcycsICdjaXRpZXMnLCAnYnVsazE4MlVzZXJzJ10pIGFzc2VydC5vayhoZWxwZXIuaW5jbHVkZXMoa2V5KSwga2V5KTsKICBhc3NlcnQubWF0Y2goaGVscGVyLCAvbG9jYWxBY2NvdW50RGF0YWJhc2UvKTsKICBhc3NlcnQub2soaGVscGVyLmluY2x1ZGVzKCdBZG1pbiBzZXNzaW9uIHJlcXVpcmVkJyksICdVc2VycyBsaXN0IGF1dGhvcml6YXRpb24gYm91bmRhcnkgbXVzdCBzdGF5IGluIGhlbHBlcicpOwp9KTsKCnRlc3QoJ0JVTEsxODc6IHBhc3N3b3JkL09UUCwgdXNlci1zdGF0dXMgYW5kIG11dGF0aW5nIEdFVCBwcmVzZXJ2ZSBRQSBhbmQgYWRtaW4gZ2F0ZXMnLCAoKSA9PiB7CiAgY29uc3QgaGVscGVyID0gcmVhZCgnc3JjL2xpYi9sb2NhbEJ1bGsxODRVc2Vycy50cycpOwogIGZvciAoY29uc3QgdG9rZW4gb2YgWydCVUxLMTg0X1dSSVRFU19FTkFCTEVEJywgJ0JVTEsxODRfUUFfREJfQUNLJywgJ0JVTEsxODRfTUFTU19TWU5DX0FDSycsCiAgICAnSV9VTkRFUlNUQU5EX1FBX0JVTEtfUkVQTEFDRU1FTlQnLCAnYnVsazE4NFVzZXJQb3N0JywgJ2J1bGsxODRVc2VyUGF0Y2gnLAogICAgJ2J1bGsxODRVc2VyU3luY0dldCcsICdidWxrMTg0UHJvZHVjdENhdGVnb3J5R2V0JywgJ2dhdGUocmVxJywgJ2Zyb21Db21wYW55KHJlcSknLAogICAgJ3ZlcmlmeUZvcmdvdChyZXEpJywgJ3Jlc2V0KHJlcSknLCAncmVzZW5kKHJlcSknXSkgewogICAgYXNzZXJ0Lm9rKGhlbHBlci5pbmNsdWRlcyh0b2tlbiksIGBTYWZldHkvZGlzcGF0Y2ggY29udHJhY3QgbWlzc2luZzogJHt0b2tlbn1gKTsKICB9CiAgYXNzZXJ0LmRvZXNOb3RNYXRjaChoZWxwZXIsIC9sZWdhY3lFeHByZXNzQnJpZGdlUmVxdWVzdHxOT1RfSU1QTEVNRU5URUR8XGI1MDFcYi8pOwp9KTsK'
$testBytes=[Convert]::FromBase64String($testData)
$sha=[System.Security.Cryptography.SHA256]::Create()
try{$digest=([BitConverter]::ToString($sha.ComputeHash([byte[]]$testBytes))).Replace('-','')}finally{$sha.Dispose()}
if($digest -ne 'CB93BAAFA8B2ADAA59FFC9CA62ADBFE399EE71B630882CFDB9DBF022150E2168'){throw 'BULK187 embedded test checksum mismatch'}
[void]$prepared.Add(@{Path=$testPath;Bytes=[byte[]]$testBytes})
$written=New-Object System.Collections.ArrayList
try {
 foreach($item in $prepared){
  if(Test-Path -LiteralPath $item.Path){throw ('BULK187 target appeared during install: '+$item.Path)}
  $absolute=Join-Path $rootPath $item.Path
  [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($absolute))
  [void]$written.Add($absolute)
  [System.IO.File]::WriteAllBytes($absolute,[byte[]]$item.Bytes)
 }
 Write-Host 'BULK187 installed 11 Signup aliases and 1 fast contract test. Existing native Users modules unchanged.'
 Write-Host 'Installer made no database, schema, or React changes. GET insert-from-company mutates data: NEVER smoke-test it.'
 Write-Host 'Next: node --test scripts/bulk187-signup-aliases.test.mjs ; npm run build ; npm run dev'
}catch{
 foreach($p in $written){if([System.IO.File]::Exists($p)){[System.IO.File]::Delete($p)}}
 throw
}
