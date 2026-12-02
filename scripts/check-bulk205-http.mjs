/** Optional localhost-only smoke. Sends GET requests only, no credentials or body output. */
import {probes,localBase} from './bulk205-contract.mjs';
const base=localBase(process.env.BULK205_NEXT_URL,'http://127.0.0.1:3000/');
let passed=0,failed=0;
for(const [label,path] of probes){
 try{
  const res=await fetch(base+path,{method:'GET',redirect:'manual',headers:{'Accept':'application/json'},signal:AbortSignal.timeout(10000)});
  // 401/403 may represent protected private APIs; 404 valid for missing IDs/slugs.
  const good=[200,401,403,404].includes(res.status);
  console.log(`${good?'PASS':'FAIL'} ${label}: HTTP ${res.status}`);
  if(good)passed++;else failed++;
  await res.body?.cancel();
 }catch(error){failed++;console.log(`FAIL ${label}: ${String(error?.cause?.code||error?.code||error?.name||'fetch failed')}`);}
}
console.log(`BULK205 SAFE HTTP: PASS=${passed} FAIL=${failed} TOTAL=${probes.length} (GET only; no credentials or writes).`);
if(failed)process.exitCode=1;
