/** Unauthenticated bounded GET-only probes against localhost Next.js. */
import {readFileSync} from 'node:fs';
import {loadBatch,selection,localOrigin,assertSafeProbe} from './bulk207-contract.mjs';
const audit=JSON.parse(readFileSync('migration/reports/bulk203-master-cutover-audit.json','utf8'));
const routes=loadBatch(audit),probes=selection(routes);
const origin=localOrigin(process.env.BULK207_NEXT_URL,'http://127.0.0.1:3000/');
let pass=0,fail=0,skip=0;
for(const p of probes){
 assertSafeProbe(p);
 try{
  const r=await fetch(origin+p.path,{method:'GET',redirect:'manual',headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
  const verdict=p.statuses.includes(r.status)?'PASS':[401,403,503].includes(r.status)?'SKIP':'FAIL';
  if(verdict==='PASS')pass++;else if(verdict==='SKIP')skip++;else fail++;
  console.log(`${verdict} ${p.label}: HTTP ${r.status}${verdict==='SKIP'?' (auth/environment unverified)':''}`);
  await r.body?.cancel();
 }catch(e){fail++;console.log(`FAIL ${p.label}: ${String(e?.cause?.code||e?.name||'request failed')}`);}
}
console.log(`BULK207 SAFE HTTP GETs: PASS=${pass} SKIP=${skip} FAIL=${fail} TOTAL=${probes.length}. No writes sent. GET /keywords/all excluded.`);
if(probes.length===0)console.log('No safe GET probes identified for BULK207; this is NOT GET parity confirmation.');
if(fail||skip)process.exitCode=1;
