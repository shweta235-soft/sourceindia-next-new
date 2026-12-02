# BULK186: Signup Part 2: 10 native aliases (9 POST, 1 GET), one node:test contract file.
# Uses the exact existing BULK183 Users wrapper bytes; all business logic stays in the existing native helpers.
# No database writes, no environment modifications, no existing-file overwrites and no ZIP.
param([string]$Project=(Get-Location).Path)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$rootPath=(Resolve-Path -LiteralPath $Project -ErrorAction Stop).Path
Set-Location -LiteralPath $rootPath
if(-not(Test-Path -LiteralPath '.git')){throw 'BULK186: Run from Next.js repository root'}
$branch=(git branch --show-current | Out-String).Trim()
if($LASTEXITCODE -ne 0 -or $branch -ne 'master'){throw 'BULK186 requires Git master branch'}
$required=@('legacy/sourceindia-express/routes/usersRoutes.js','legacy/sourceindia-express/controllers/usersController.js','src/lib/localBulk183UsersCore.ts','src/lib/localBulk183UsersProfile.ts')
foreach($f in $required){if(-not(Test-Path -LiteralPath $f -PathType Leaf)){throw ('BULK186 prerequisite missing: '+$f)}}
$routes=Get-Content -LiteralPath 'legacy/sourceindia-express/routes/usersRoutes.js' -Raw
$ctrl=Get-Content -LiteralPath 'legacy/sourceindia-express/controllers/usersController.js' -Raw
$ops=@(
 @{Tail='send-otp';Method='POST';Handler='sendOtp';Call='bulk183UsersPost(req,''send-otp'')'},
 @{Tail='verify-otp';Method='POST';Handler='verifyOtp';Call='bulk183UsersPost(req,''verify-otp'')'},
 @{Tail='login';Method='POST';Handler='login';Call='bulk183UsersPost(req,''login'')'},
 @{Tail='send-login-otp';Method='POST';Handler='sendLoginotp';Call='bulk183UsersPost(req,''send-login-otp'')'},
 @{Tail='verify-login-otp';Method='POST';Handler='verifyLoginotp';Call='bulk183UsersPost(req,''verify-login-otp'')'},
 @{Tail='register';Method='POST';Handler='register';Call='bulk183UsersPost(req,''register'')'},
 @{Tail='change-password';Method='POST';Handler='changePassword';Call='bulk183UsersPost(req,''change-password'')'},
 @{Tail='impersonate-login';Method='POST';Handler='impersonateLogin';Call='bulk183UsersPost(req,''impersonate-login'')'},
 @{Tail='profile';Method='GET';Handler='getProfile';Call='bulk183ProfileGet(req)'},
 @{Tail='update-profile';Method='POST';Handler='updateProfile';Call='bulk183ProfilePost(req)'}
)
if($ops.Count -ne 10){throw 'BULK186 exact route count preflight failed'}
$testPath='scripts/bulk186-signup-aliases.test.mjs'
if(Test-Path -LiteralPath $testPath){throw ('BULK186 refuses to overwrite: '+$testPath)}
$prepared=New-Object System.Collections.ArrayList
foreach($op in $ops){
 $tail=$op.Tail
 $source="src/app/v2/api/users/$tail/route.ts"
 $target="src/app/v2/api/signup/$tail/route.ts"
 if(-not(Test-Path -LiteralPath $source -PathType Leaf)){throw ('BULK186 Users handler missing: '+$source)}
 if(Test-Path -LiteralPath $target){throw ('BULK186 refuses to overwrite: '+$target)}
 $pattern='router\.'+$op.Method.ToLowerInvariant()+'\(\s*[''"]'+[regex]::Escape('/'+$tail)+'[''"]'
 if($routes -notmatch $pattern){throw ('BULK186 original Express registration missing: '+$op.Method+' /'+$tail)}
 if(-not $ctrl.Contains('exports.'+$op.Handler+' =')){throw ('BULK186 original controller handler missing: '+$op.Handler)}
 $bytes=[System.IO.File]::ReadAllBytes((Join-Path $rootPath $source))
 $src=[System.Text.Encoding]::UTF8.GetString($bytes)
 if($src -notmatch ('export async function '+$op.Method+'\s*\(') -or -not $src.Contains($op.Call)){throw ('BULK186 Users native dispatch mismatch: '+$source)}
 if($src -notmatch 'localBulk183Users(Core|Profile)' -or $src -match 'legacyExpressBridgeRequest|NOT_IMPLEMENTED|\b501\b|TODO'){throw ('BULK186 unsafe Users wrapper: '+$source)}
 [void]$prepared.Add(@{Path=$target;Bytes=[byte[]]$bytes})
}
# One Node contract test; embedded SHA-256 is checked before writing files.
$testData='aW1wb3J0IHRlc3QgZnJvbSAnbm9kZTp0ZXN0JzsKaW1wb3J0IGFzc2VydCBmcm9tICdub2RlOmFzc2VydC9zdHJpY3QnOwppbXBvcnQgeyBleGlzdHNTeW5jLCByZWFkRmlsZVN5bmMgfSBmcm9tICdub2RlOmZzJzsKaW1wb3J0IHsgam9pbiB9IGZyb20gJ25vZGU6cGF0aCc7Cgpjb25zdCBiYXNlID0gcHJvY2Vzcy5jd2QoKTsKY29uc3QgcGF0aCA9IChwKSA9PiBqb2luKGJhc2UsIHApOwpjb25zdCByZWFkID0gKHApID0+IHJlYWRGaWxlU3luYyhwYXRoKHApLCAndXRmOCcpOwpjb25zdCBvcGVyYXRpb25zID0gWwogIFsic2VuZC1vdHAiLCAiUE9TVCIsICJzZW5kT3RwIiwgImJ1bGsxODNVc2Vyc1Bvc3QocmVxLCdzZW5kLW90cCcpIl0sCiAgWyJ2ZXJpZnktb3RwIiwgIlBPU1QiLCAidmVyaWZ5T3RwIiwgImJ1bGsxODNVc2Vyc1Bvc3QocmVxLCd2ZXJpZnktb3RwJykiXSwKICBbImxvZ2luIiwgIlBPU1QiLCAibG9naW4iLCAiYnVsazE4M1VzZXJzUG9zdChyZXEsJ2xvZ2luJykiXSwKICBbInNlbmQtbG9naW4tb3RwIiwgIlBPU1QiLCAic2VuZExvZ2lub3RwIiwgImJ1bGsxODNVc2Vyc1Bvc3QocmVxLCdzZW5kLWxvZ2luLW90cCcpIl0sCiAgWyJ2ZXJpZnktbG9naW4tb3RwIiwgIlBPU1QiLCAidmVyaWZ5TG9naW5vdHAiLCAiYnVsazE4M1VzZXJzUG9zdChyZXEsJ3ZlcmlmeS1sb2dpbi1vdHAnKSJdLAogIFsicmVnaXN0ZXIiLCAiUE9TVCIsICJyZWdpc3RlciIsICJidWxrMTgzVXNlcnNQb3N0KHJlcSwncmVnaXN0ZXInKSJdLAogIFsiY2hhbmdlLXBhc3N3b3JkIiwgIlBPU1QiLCAiY2hhbmdlUGFzc3dvcmQiLCAiYnVsazE4M1VzZXJzUG9zdChyZXEsJ2NoYW5nZS1wYXNzd29yZCcpIl0sCiAgWyJpbXBlcnNvbmF0ZS1sb2dpbiIsICJQT1NUIiwgImltcGVyc29uYXRlTG9naW4iLCAiYnVsazE4M1VzZXJzUG9zdChyZXEsJ2ltcGVyc29uYXRlLWxvZ2luJykiXSwKICBbInByb2ZpbGUiLCAiR0VUIiwgImdldFByb2ZpbGUiLCAiYnVsazE4M1Byb2ZpbGVHZXQocmVxKSJdLAogIFsidXBkYXRlLXByb2ZpbGUiLCAiUE9TVCIsICJ1cGRhdGVQcm9maWxlIiwgImJ1bGsxODNQcm9maWxlUG9zdChyZXEpIl0KXTsKCmNvbnN0IG9yaWdpbmFsID0gcmVhZCgnbGVnYWN5L3NvdXJjZWluZGlhLWV4cHJlc3Mvcm91dGVzL3VzZXJzUm91dGVzLmpzJyk7CmNvbnN0IGNvbnRyb2xsZXIgPSByZWFkKCdsZWdhY3kvc291cmNlaW5kaWEtZXhwcmVzcy9jb250cm9sbGVycy91c2Vyc0NvbnRyb2xsZXIuanMnKTsKCnRlc3QoJ0JVTEsxODY6IGV4YWN0IDEwIHNpZ251cCBtZXRob2Qtcm91dGUgcmVnaXN0cmF0aW9ucyBzaGFyZSBFeHByZXNzIHVzZXJzUm91dGVzLmpzJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChvcGVyYXRpb25zLmxlbmd0aCwgMTApOwogIGZvciAoY29uc3QgW3RhaWwsIG1ldGhvZCwgaGFuZGxlcl0gb2Ygb3BlcmF0aW9ucykgewogICAgYXNzZXJ0Lm1hdGNoKG9yaWdpbmFsLCBuZXcgUmVnRXhwKGByb3V0ZXJcXC4ke21ldGhvZC50b0xvd2VyQ2FzZSgpfVxcKFxccypbJyJdLyR7dGFpbH1bJyJdYCksIHRhaWwpOwogICAgYXNzZXJ0Lm9rKGNvbnRyb2xsZXIuaW5jbHVkZXMoYGV4cG9ydHMuJHtoYW5kbGVyfSA9YCksIGBPcmlnaW5hbCBoYW5kbGVyIG1pc3Npbmc6ICR7aGFuZGxlcn1gKTsKICB9Cn0pOwoKdGVzdCgnQlVMSzE4NjogZXZlcnkgU2lnbnVwIHJvdXRlIGlzIGFuIGV4YWN0IGJ5dGUtZm9yLWJ5dGUgYWxpYXMgb2YgbmF0aXZlIFVzZXJzIHdyYXBwZXInLCAoKSA9PiB7CiAgZm9yIChjb25zdCBbdGFpbCwgbWV0aG9kLCAsIGNhbGxdIG9mIG9wZXJhdGlvbnMpIHsKICAgIGNvbnN0IGFsaWFzID0gYHNyYy9hcHAvdjIvYXBpL3NpZ251cC8ke3RhaWx9L3JvdXRlLnRzYDsKICAgIGNvbnN0IHVzZXIgPSBgc3JjL2FwcC92Mi9hcGkvdXNlcnMvJHt0YWlsfS9yb3V0ZS50c2A7CiAgICBhc3NlcnQub2soZXhpc3RzU3luYyhwYXRoKGFsaWFzKSksIGFsaWFzKTsKICAgIGFzc2VydC5vayhleGlzdHNTeW5jKHBhdGgodXNlcikpLCB1c2VyKTsKICAgIGFzc2VydC5kZWVwRXF1YWwocmVhZEZpbGVTeW5jKHBhdGgoYWxpYXMpKSwgcmVhZEZpbGVTeW5jKHBhdGgodXNlcikpLCBgQWxpYXMgZHJpZnQ6ICR7dGFpbH1gKTsKICAgIGFzc2VydC5tYXRjaChyZWFkKGFsaWFzKSwgbmV3IFJlZ0V4cChgZXhwb3J0IGFzeW5jIGZ1bmN0aW9uICR7bWV0aG9kfVxccypcXChgKSwgYWxpYXMpOwogICAgYXNzZXJ0Lm9rKHJlYWQoYWxpYXMpLmluY2x1ZGVzKGNhbGwpLCBgV3JvbmcgZGlzcGF0Y2ggaW4gJHthbGlhc31gKTsKICAgIGFzc2VydC5tYXRjaChyZWFkKGFsaWFzKSwgL2V4cG9ydCBjb25zdCBydW50aW1lXHMqPVxzKlsnIl1ub2RlanNbJyJdLyk7CiAgfQp9KTsKCnRlc3QoJ0JVTEsxODY6IHVzZSBleGlzdGluZyBuYXRpdmUgaGVscGVycywgbmV2ZXIgbGVnYWN5IGJyaWRnZSBvciBkdXBsaWNhdGVkIFNRTCcsICgpID0+IHsKICBmb3IgKGNvbnN0IFt0YWlsXSBvZiBvcGVyYXRpb25zKSB7CiAgICBjb25zdCBzID0gcmVhZChgc3JjL2FwcC92Mi9hcGkvc2lnbnVwLyR7dGFpbH0vcm91dGUudHNgKTsKICAgIGFzc2VydC5tYXRjaChzLCAvQFwvbGliXC9sb2NhbEJ1bGsxODNVc2VycyhDb3JlfFByb2ZpbGUpLyk7CiAgICBhc3NlcnQuZG9lc05vdE1hdGNoKHMsIC9sZWdhY3lFeHByZXNzQnJpZGdlUmVxdWVzdHxcYjUwMVxifE5PVF9JTVBMRU1FTlRFRHxUT0RPfFNFTEVDVFxzK3xJTlNFUlRccyt8VVBEQVRFXHMrfERFTEVURVxzK0ZST00vaSk7CiAgfQp9KTsKCnRlc3QoJ0JVTEsxODY6IHB1YmxpYyBhbmQgYXV0aGVudGljYXRlZCByb3V0ZXMga2VlcCBvcmlnaW5hbCBtZXRob2QgYW5kIG1pZGRsZXdhcmUgY29udHJhY3RzJywgKCkgPT4gewogIGZvciAoY29uc3QgdCBvZiBbJ2NoYW5nZS1wYXNzd29yZCcsICdwcm9maWxlJywgJ3VwZGF0ZS1wcm9maWxlJ10pIHsKICAgIGFzc2VydC5tYXRjaChvcmlnaW5hbCwgbmV3IFJlZ0V4cChgcm91dGVyXFwuKD86Z2V0fHBvc3QpXFwoXFxzKlsnIl0vJHt0fVsnIl0sXFxzKmF1dGhNaWRkbGV3YXJlYCkpOwogIH0KICBhc3NlcnQuZXF1YWwob3BlcmF0aW9ucy5maWx0ZXIoKFssIG1ldGhvZF0pID0+IG1ldGhvZCA9PT0gJ1BPU1QnKS5sZW5ndGgsIDkpOwogIGFzc2VydC5lcXVhbChvcGVyYXRpb25zLmZpbHRlcigoWywgbWV0aG9kXSkgPT4gbWV0aG9kID09PSAnR0VUJykubGVuZ3RoLCAxKTsKfSk7Cgp0ZXN0KCdCVUxLMTg2OiBuYXRpdmUgVXNlcnMgY29yZSBrZWVwcyBndWFyZGVkIGFjY291bnQgd3JpdGVzIGFuZCBzZWN1cmUgYXV0aCBmbG93cycsICgpID0+IHsKICBjb25zdCBjb3JlID0gcmVhZCgnc3JjL2xpYi9sb2NhbEJ1bGsxODNVc2Vyc0NvcmUudHMnKTsKICBmb3IgKGNvbnN0IHRva2VuIG9mIFsnYnVsazE4M1VzZXJzUG9zdCcsICdiY3J5cHQuY29tcGFyZScsICdpc3N1ZUxvY2FsQXV0aFRva2VuJywgJ3ZlcmlmeUxvY2FsQXV0aFRva2VuJywKICAgICd0aW1pbmdTYWZlRXF1YWwnLCAnY3JlYXRlSG1hYycsICdxYUdhdGUocmVxJywgJ2FkbWluU2Vzc2lvbkNvb2tpZScsICdCVUxLMTgzX1dSSVRFU19FTkFCTEVEJywKICAgICdCVUxLMTgzX1FBX0RCX0FDSycsICdCVUxLMTgzX0lNUEVSU09OQVRJT05fRU5BQkxFRCcsICdnZXRDb25uZWN0aW9uJywgJ3JvbGxiYWNrJywgJ2NvbW1pdCddKSB7CiAgICBhc3NlcnQub2soY29yZS5pbmNsdWRlcyh0b2tlbiksIHRva2VuKTsKICB9CiAgYXNzZXJ0LmRvZXNOb3RNYXRjaChjb3JlLCAvbGVnYWN5RXhwcmVzc0JyaWRnZVJlcXVlc3R8XGI1MDFcYnxOT1RfSU1QTEVNRU5URUQvKTsKfSk7Cgp0ZXN0KCdCVUxLMTg2OiBwcm9maWxlIHJvdXRlcyBwcmVzZXJ2ZSBiZWFyZXIgYXV0aCBhbmQgaXNvbGF0ZWQgUUEgbXVsdGlwYXJ0IHByb3RlY3Rpb25zJywgKCkgPT4gewogIGNvbnN0IHByb2ZpbGUgPSByZWFkKCdzcmMvbGliL2xvY2FsQnVsazE4M1VzZXJzUHJvZmlsZS50cycpOwogIGZvciAoY29uc3QgdG9rZW4gb2YgWydidWxrMTgzUHJvZmlsZUdldCcsICdidWxrMTgzUHJvZmlsZVBvc3QnLCAnb3duQmVhcmVyKHJlcSknLAogICAgJ0JVTEsxODNfUUFfVVBMT0FEX1JPT1QnLCAncWFHYXRlKHJlcScsICdzYWZlTWFnaWMnLCAnd3JpdGVRYUZpbGVzJ10pIHsKICAgIGFzc2VydC5vayhwcm9maWxlLmluY2x1ZGVzKHRva2VuKSwgdG9rZW4pOwogIH0KICBhc3NlcnQuZG9lc05vdE1hdGNoKHByb2ZpbGUsIC9sZWdhY3lFeHByZXNzQnJpZGdlUmVxdWVzdHxcYjUwMVxifE5PVF9JTVBMRU1FTlRFRC8pOwp9KTsK'
$testBytes=[Convert]::FromBase64String($testData)
$sha=[System.Security.Cryptography.SHA256]::Create()
try{$digest=([BitConverter]::ToString($sha.ComputeHash([byte[]]$testBytes))).Replace('-','')}finally{$sha.Dispose()}
if($digest -ne 'FFE769F4FB3191020DF941A4892E75A7BC70F2ABE4A972DE1B9FA3AACA565B76'){throw 'BULK186 embedded test SHA-256 mismatch'}
[void]$prepared.Add(@{Path=$testPath;Bytes=[byte[]]$testBytes})
$written=New-Object System.Collections.ArrayList
try {
 foreach($item in $prepared){
  if(Test-Path -LiteralPath $item.Path){throw ('BULK186 target appeared during installation: '+$item.Path)}
  $absolute=Join-Path $rootPath $item.Path
  [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($absolute))
  [void]$written.Add($absolute)
  [System.IO.File]::WriteAllBytes($absolute,[byte[]]$item.Bytes)
 }
 Write-Host 'BULK186 installed 10 Signup route.ts aliases and 1 contract test. Existing Users routes unchanged.'
 Write-Host 'BULK186 does not execute any database write or send mail.'
 Write-Host 'Next: node --test scripts/bulk186-signup-aliases.test.mjs; npm run build; npm run dev'
}catch{
 foreach($p in $written){if([System.IO.File]::Exists($p)){[System.IO.File]::Delete($p)}}
 throw
}
