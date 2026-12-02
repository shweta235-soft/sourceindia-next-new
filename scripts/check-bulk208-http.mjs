/** Anonymous localhost-only six GET checks, no credentials or response body logging. */
import {readFileSync} from 'node:fs';
import {loadBatch,safeProbes,assertSafeProbe,loopbackOrigin} from './bulk208-contract.mjs';
const audit=JSON.parse(readFileSync('migration/reports/bulk203-master-cutover-audit.json','utf8'));
const probes=safeProbes(loadBatch(audit));
if(probes.length!==6)throw Error('Expected exactly six approved safe GET probes.');
const base=loopbackOrigin(process.env.BULK208_NEXT_URL);
let pass=0,fail=0,skip=0;
for(const p of probes){
 assertSafeProbe(p);
 try{
  const r=await fetch(base+p.url,{method:'GET',redirect:'manual',headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
  const verdict=p.statuses.includes(r.status)?'PASS':r.status===503?'SKIP':'FAIL';
  if(verdict==='PASS')pass++;else if(verdict==='SKIP')skip++;else fail++;
  console.log(`${verdict} ${p.label}: HTTP ${r.status}${verdict==='SKIP'?' (environment unavailable)':''}`);
  await r.body?.cancel();
 }catch(e){fail++;console.log('FAIL '+p.label+': '+String(e?.cause?.code||e?.name||'request failed'));}
}
console.log(`BULK208 SAFE HTTP GETs: PASS=${pass} SKIP=${skip} FAIL=${fail} TOTAL=${probes.length}. No writes sent.`);
if(fail||skip)process.exitCode=1;
