/** BULK225 safe bridge-off probe, no real API methods or authorized writes. */
const base=(process.env.BULK225_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const target=base+'/v2/api/__bulk225_unregistered_safe_probe__';
const verbs=['GET','HEAD','OPTIONS','POST','PUT','PATCH','DELETE'];
let passed=0,failed=0;
for(const method of verbs){
 try{
  const response=await fetch(target,{method,redirect:'manual',signal:AbortSignal.timeout(12000)});
  const guarded=response.status===404 && response.headers.get('x-sourceindia-legacy-bridge')==='disabled';
  if(!guarded)throw Error('expected 404 and disabled marker, got '+response.status+' header='+response.headers.get('x-sourceindia-legacy-bridge'));
  console.log('PASS '+method+' unregistered legacy catch-all: 404 disabled');passed++;
 }catch(error){console.error('FAIL '+method+': '+(error?.message||String(error)));failed++;}
}
console.log('BULK225 BRIDGE-OFF HTTP: PASS='+passed+' FAIL='+failed+' TOTAL='+verbs.length+'; unmatched route only, no authorized writes');
if(failed)process.exitCode=1;
