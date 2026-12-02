# BULK196 local admin JWT secret configuration fix (v2: PowerShell 5.1 Git stderr fix).
# Edits ONLY JWT_SECRET in the local Next.js .env.local; does not change code or DB.
# Designed for Windows PowerShell 5.1 and later.
param([string]$Project='E:\nextjs\sourceindia-next-new')
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest

$root=(Resolve-Path -LiteralPath $Project -ErrorAction Stop).Path
if(!(Test-Path -LiteralPath (Join-Path $root '.git') -PathType Container)){
  throw 'BULK196: project must be the Next.js Git repository root.'
}
$envFile=Join-Path $root '.env.local'
if(!(Test-Path -LiteralPath $envFile -PathType Leaf)){
  throw 'BULK196: .env.local not found; nothing changed.'
}
Push-Location -LiteralPath $root
try {
  # git ls-files --cached reports tracked files without treating
  # a normal, untracked .env.local as a native PowerShell error.
  $tracked = @(& git ls-files --cached -- '.env.local')
  if($LASTEXITCODE -ne 0){throw 'BULK196: Git tracking check failed; nothing changed.'}
  if($tracked.Count -gt 0){throw 'BULK196: .env.local is tracked by Git. Refusing to put a secret in it.'}
  & git check-ignore -q -- '.env.local'
  if($LASTEXITCODE -ne 0){throw 'BULK196: .env.local is NOT git-ignored. Refusing to add a secret.'}
}finally {Pop-Location}

$bytes=[IO.File]::ReadAllBytes($envFile)
$hasBom=($bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191)
$strictUtf8=New-Object System.Text.UTF8Encoding($false,$true)
$offset=0
if($hasBom){$offset=3}
try{$content=$strictUtf8.GetString($bytes,$offset,$bytes.Length-$offset)}
catch{throw 'BULK196: .env.local is not valid UTF-8; nothing changed.'}
if($content.IndexOf([char]0) -ge 0){throw 'BULK196: unexpected NUL in .env.local; nothing changed.'}
$pattern='(?m)^[ \t]*(?:export[ \t]+)?JWT_SECRET[ \t]*=[^\r\n]*'
$matches=[regex]::Matches($content,$pattern)
if($matches.Count -gt 1){throw 'BULK196: duplicate JWT_SECRET entries; refusing an ambiguous edit.'}
$hadShort=$false
if($matches.Count -eq 1){
  $entry=$matches[0].Value
  $val=$entry.Substring($entry.IndexOf('=')+1).Trim()
  # Standard dotenv quoted string values; an inline comment is not treated as a secret.
  if($val.Length -ge 2 -and (($val[0] -eq '"' -and $val[$val.Length-1] -eq '"') -or ($val[0] -eq "'" -and $val[$val.Length-1] -eq "'"))){
    $val=$val.Substring(1,$val.Length-2)
  }
  if([Text.Encoding]::UTF8.GetByteCount($val) -ge 32){
    Write-Host 'BULK196 JWT_SECRET already meets 32-byte minimum. No file change.' -ForegroundColor Green
    exit 0
  }
  $hadShort=($val.Length -gt 0)
}

$random=New-Object byte[] 48
$rng=[Security.Cryptography.RandomNumberGenerator]::Create()
try{$rng.GetBytes($random)}finally{$rng.Dispose()}
$newSecret=[Convert]::ToBase64String($random).TrimEnd('=').Replace('+','-').Replace('/','_')
if([Text.Encoding]::UTF8.GetByteCount($newSecret) -lt 32){throw 'BULK196: entropy check failed; nothing changed.'}
$newAssignment='JWT_SECRET='+$newSecret
if($matches.Count -eq 1){
  $m=$matches[0]
  $updated=$content.Substring(0,$m.Index)+$newAssignment+$content.Substring($m.Index+$m.Length)
}else{
  $nl="`n"
  if($content.Contains("`r`n")){$nl="`r`n"}
  if($content.Length -gt 0 -and !$content.EndsWith("`n") -and !$content.EndsWith("`r")){$content+=$nl}
  $updated=$content+$newAssignment+$nl
}
$encoder=New-Object System.Text.UTF8Encoding($hasBom)
$encoded=$encoder.GetBytes($updated)
$tmp=Join-Path $root ('.env.local.bulk196-'+[Guid]::NewGuid().ToString('N')+'.tmp')
try{
  [IO.File]::WriteAllBytes($tmp,$encoded)
  # Replace in place without creating a persistent backup; preserves all unrelated lines.
  [IO.File]::Replace($tmp,$envFile,$null)
}finally{
  if(Test-Path -LiteralPath $tmp){Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue}
}
if($hadShort){Write-Warning 'A prior short JWT_SECRET was replaced. Tokens signed with that old value will need fresh login.'}
Write-Host 'BULK196: JWT_SECRET configured (64 URL-safe characters). Value not displayed.' -ForegroundColor Green
Write-Host 'Existing .env.local settings preserved. No DB, schema, route, or React files changed.'
Write-Host 'Restart npm run dev, then recheck POST /v2/api/admin/login with {}.'
