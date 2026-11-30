/** Anonymous destructive request denial only — no valid DB mutations. */
const base=process.env.BULK147_URL||'http://localhost:3000';
const checks=[['DELETE','/v2/api/registrations/1'],['DELETE','/v2/api/registrations/delete-selected'],['PATCH','/v2/api/registrations/1/delete_status']];
let pass=0,fail=0;
for(const [method,path] of checks){try{
 const r=await fetch(base+path,{method,headers:{'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(15000)});
 if(r.status===403){pass++;console.log('PASS anonymous denied',method,path,403)}else{fail++;console.log('FAIL',method,path,r.status)}
}catch(e){fail++;console.log('ERROR',path,e.message)}}
console.log(`BULK147 SAFE HTTP: PASS=${pass} FAIL=${fail} TOTAL=${checks.length}`);if(fail)process.exitCode=1;
