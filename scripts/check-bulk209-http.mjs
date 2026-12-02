/** Read-only, unauthenticated Next.js localhost smoke checks. Sends exactly eight whitelisted GETs. */
import {readFileSync} from 'node:fs';
import {loadBatch,approvedProbes,assertSafeProbe,loopbackOrigin} from './bulk209-contract.mjs';
const audit=JSON.parse(readFileSync('migration/reports/bulk203-master-cutover-audit.json','utf8'));
const probes=approvedProbes(loadBatch(audit));
if(probes.length!==8)throw Error('BULK209 expected eight whitelisted GET probes.');
const base=loopbackOrigin(process.env.BULK209_NEXT_URL);
let pass=0,fail=0,skip=0;
for(const p of probes){
 assertSafeProbe(p);
 try{
  const r=await fetch(base+p.url,{method:'GET',redirect:'manual',headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
  const result=p.status.includes(r.status)?'PASS':r.status===503?'SKIP':'FAIL';
  if(result==='PASS')pass++;else if(result==='SKIP')skip++;else fail++;
  console.log(`${result} ${p.label}: HTTP ${r.status}`);
  await r.body?.cancel();
 }catch(e){fail++;console.log(`FAIL ${p.label}: ${String(e?.cause?.code||e?.name||'connection failed')}`);}
}
console.log(`BULK209 SAFE HTTP GETs: PASS=${pass} SKIP=${skip} FAIL=${fail} TOTAL=${probes.length}. No writes, external PIN lookups or credentials.`);
if(fail||skip)process.exitCode=1;
