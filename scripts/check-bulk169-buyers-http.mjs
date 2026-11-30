// BULK169 safe HTTP smoke: GET only, no DB mutation, no PII logged.
const url=(process.env.BULK169_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const cookie=process.env.BULK169_ADMIN_COOKIE||'';
const cases=[['/count',cookie?200:401],['/999999999999999',cookie?404:401]];
let pass=0,fail=0;
for(const [suffix,expected] of cases){
 try{
  const r=await fetch(url+'/v2/api/buyers'+suffix,{method:'GET',headers:cookie?{Cookie:cookie}:{},redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(r.status===expected){pass++;console.log(`PASS ${r.status} GET ${suffix}`);}
  else{fail++;console.log(`FAIL ${r.status} GET ${suffix}; expected ${expected}`);}
 }catch(e){fail++;console.log(`FAIL GET ${suffix}: ${e?.cause?.code||e?.message||'connection failure'}`);}
}
console.log(`BULK169 SAFE HTTP: PASS=${pass} FAIL=${fail}`);
if(fail)process.exitCode=1;
