/** BULK232: signed Admin GET checks. Cookie ONLY from transient process env. NEVER prints response rows. */
import {cases,checkPayload,normalizeSessionCookie,safeLocalBase} from './bulk232-response-contracts.mjs';
const base=safeLocalBase(process.env.BULK232_NEXT_URL||'http://127.0.0.1:3000');
let cookie;
try{cookie=normalizeSessionCookie(process.env.BULK232_ADMIN_COOKIE||'');}
catch{console.error('SKIP authenticated checks: supply signed si_admin_session locally via the installer -RunAuthenticated switch. Do not paste the cookie into chat.');process.exit(2);}
if(process.env.SOURCEINDIA_LEGACY_BRIDGE_ENABLED==='1'){
 console.error('FAIL bridge is explicitly enabled in this terminal; disable before acceptance');process.exit(1);
}
let pass=0,fail=0;
for(const c of cases){
 try{
  const response=await fetch(base+c.path,{method:'GET',redirect:'manual',headers:{cookie,accept:'application/json','cache-control':'no-store'},signal:AbortSignal.timeout(15000)});
  if(response.status!==200){
   fail++;
   const reason=response.status===401?'invalid/expired Admin session':response.status===403?'permission denied':response.status===404?'missing action':response.status===502||response.status===503?'native handler/DB unavailable':'unexpected HTTP status';
   console.error('FAIL '+c.key+': HTTP '+response.status+' ('+reason+')');
   continue;
  }
  const cacheControl=(response.headers.get('cache-control')||'').toLowerCase();
  if(!cacheControl.includes('private')||!cacheControl.includes('no-store')){
   fail++;console.error('FAIL '+c.key+': missing private/no-store cache policy');continue;
  }
  if(!response.headers.get('content-type')?.toLowerCase().includes('application/json')){
   fail++;console.error('FAIL '+c.key+': non-JSON content type');continue;
  }
  let body;
  try{body=await response.json();}catch{fail++;console.error('FAIL '+c.key+': invalid JSON');continue;}
  const reason=checkPayload(c,body);
  if(reason){fail++;console.error('FAIL '+c.key+': '+reason);}
  else{pass++;console.log('PASS '+c.key+': authenticated HTTP 200 and '+c.shape+' response shape');}
 }catch(error){fail++;console.error('FAIL '+c.key+': request failed ('+(error instanceof Error?error.name:'unknown')+')');}
}
console.log(`BULK232 AUTHENTICATED GET: PASS=${pass} FAIL=${fail} TOTAL=${cases.length}; no writes/uploads, no PII logged; does not prove all Admin actions or DB parity`);
if(fail)process.exitCode=1;