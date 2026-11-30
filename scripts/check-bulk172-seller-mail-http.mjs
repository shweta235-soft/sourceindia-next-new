/** Read-only smoke: no write requests, no authorization token required. */
const base=(process.env.BULK172_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const cases=[
 {path:'/v2/api/sellers/get-email-template',expected:401},
 {path:'/v2/api/sellers/get-email-template?notcomplete=0',expected:401},
 {path:'/v2/api/sellers/sendmail-cron',expected:401},
];
let pass=0,fail=0;
for(const {path,expected} of cases){
 try{const res=await fetch(base+path,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(12000)});
  if(res.status===expected){pass++;console.log(`PASS ${expected} GET ${path}`);}else{fail++;console.log(`FAIL GET ${path}: expected ${expected}, received ${res.status}`);}
 }catch(e){fail++;console.log(`FAIL GET ${path}: ${e?.cause?.code||e?.name||'connection error'}`);}
}
console.log(`BULK172 SAFE HTTP: PASS=${pass} FAIL=${fail}`);
if(fail)process.exitCode=1;
