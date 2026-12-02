// Anonymous safety boundary only. Never sends credentials or write methods.
const base=(process.env.BULK202_NEXT_BASE||'http://127.0.0.1:3000').replace(/\/$/,'');
const targets=['/v2/api/buyers/','/v2/api/buyers/999999999999999'];
let passed=0;
for(const path of targets){
 try{
  const r=await fetch(base+path,{method:'GET',cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(8000)});
  const ok=r.status===401;
  console.log(`${ok?'PASS':'FAIL'} GET ${path}: ${r.status} (expected 401)`);
  if(ok)passed++;
 }catch(e){console.error(`FAIL GET ${path}: ${e instanceof Error?e.message:'unknown error'}`);}
}
console.log(`BULK202 SAFE HTTP: ${passed}/${targets.length} PASS; no writes, no response bodies`);
if(passed!==targets.length)process.exitCode=1;
