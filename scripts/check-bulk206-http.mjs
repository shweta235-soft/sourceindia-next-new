/** Optional GET-only smoke against localhost Next. No credentials or API payload output. */
import {readProbes,localOrigin,isGetProbe} from './bulk206-contract.mjs';
const base=localOrigin(process.env.BULK206_NEXT_URL,'http://127.0.0.1:3000/');
let pass=0,skip=0,fail=0;
for(const {label,path} of readProbes){
 if(!isGetProbe(path))throw Error('Refusing unapproved HTTP probe: '+path);
 try{
  const r=await fetch(base+path,{method:'GET',redirect:'manual',headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
  // Service unavailable or protected APIs are unverified, not passes.
  const result=r.status===503||r.status===401||r.status===403?'SKIP':r.status===200||r.status===400||r.status===404?'PASS':'FAIL';
  if(result==='PASS')pass++; else if(result==='SKIP')skip++;else fail++;
  console.log(`${result} ${label}: HTTP ${r.status}${result==='SKIP'?' (environment/auth not verified)':''}`);
  await r.body?.cancel();
 }catch(e){fail++;console.log(`FAIL ${label}: ${String(e?.cause?.code||e?.name||'connection error')}`);}
}
console.log(`BULK206 SAFE HTTP GETs: PASS=${pass} SKIP=${skip} FAIL=${fail} TOTAL=${readProbes.length}. No writes sent.`);
if(fail||skip)process.exitCode=1;
