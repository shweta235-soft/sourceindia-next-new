// Anonymous GET-only smoke; never makes writes and never prints response bodies.
const base=(process.env.BULK201_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const cases=[['/v2/api/buyers/',[401]],['/v2/api/buyers/999999999999999',[401]]];
let pass=0,fail=0;
for(const [p,expected] of cases){
 try{const u=new URL(base+p);if(!['127.0.0.1','localhost','::1'].includes(u.hostname))throw Error('Only localhost checks allowed');
  const res=await fetch(u,{method:'GET',headers:{accept:'application/json'},redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(12000)});
  const ok=expected.includes(res.status);if(ok){pass++;console.log('PASS GET '+p+' '+res.status);}else{fail++;console.log('FAIL GET '+p+' '+res.status+', expected '+expected.join('/'));}
 }catch(err){fail++;console.log('FAIL GET '+p+' '+(err.cause?.code||err.message));}
}
console.log(`BULK201 SAFE HTTP: ${pass}/${cases.length} PASS; ${fail} FAIL; no writes or response bodies.`);
if(fail)process.exitCode=1;
