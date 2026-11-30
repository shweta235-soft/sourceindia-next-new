// Safe BULK168 HTTP smoke: no write requests, no credentials printed.
const base=(process.env.BULK168_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const cookie=process.env.BULK168_ADMIN_COOKIE||'';
const cases=['/count','/server-side?page=1&limit=2','/999999999999999','/get-buyer-sourcing-interests'];
let pass=0,fail=0;
for(const suffix of cases){
 try{
  const response=await fetch(base+'/v2/api/buyers'+suffix,{method:'GET',headers:cookie?{Cookie:cookie}:{},cache:'no-store',signal:AbortSignal.timeout(12000),redirect:'manual'});
  const expected=cookie?(suffix==='/999999999999999'?[404]:suffix==='/get-buyer-sourcing-interests'?[400]:[200]):[401];
  const ok=expected.includes(response.status);
  if(ok){pass++;console.log(`PASS ${response.status} GET ${suffix}`);}else{fail++;console.log(`FAIL ${response.status} GET ${suffix}; expected ${expected.join('/')}`);}
 }catch(e){fail++;console.log(`FAIL GET ${suffix}: ${e?.cause?.code||e?.message||'connection error'}`);}
}
console.log(`BULK168 SAFE HTTP: PASS=${pass} FAIL=${fail}`);
if(fail)process.exitCode=1;
