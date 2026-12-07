/** BULK232: safe anonymous boundary checks. No cookies or writes. */
import {cases,safeLocalBase} from './bulk232-response-contracts.mjs';
const base=safeLocalBase(process.env.BULK232_NEXT_URL||'http://127.0.0.1:3000');
let pass=0,fail=0;
for(const c of cases){
 try{
  const response=await fetch(base+c.path,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(15000),headers:{accept:'application/json'}});
  if(response.status===401){pass++;console.log('PASS '+c.key+': anonymous 401');}
  else{fail++;console.error('FAIL '+c.key+': anonymous expected 401, received '+response.status);}
 }catch(error){fail++;console.error('FAIL '+c.key+': request failed ('+(error instanceof Error?error.name:'unknown')+')');}
}
console.log(`BULK232 ANON HTTP PASS=${pass} FAIL=${fail} TOTAL=${cases.length}; NOT signed-session parity`);
if(fail)process.exitCode=1;