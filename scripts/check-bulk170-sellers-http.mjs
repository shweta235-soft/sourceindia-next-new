/** GET-only BULK170 HTTP check; no mutations, credentials never logged. */
const base=(process.env.BULK170_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const cookie=process.env.BULK170_ADMIN_COOKIE||'';
const cases=cookie?[
 ['/count',[200]],['/server-side?page=1&limit=2',[200]],['/designations?status=1',[200]],['/nature_business',[200]],['/with-messages',[200]],['/999999999999999',[404]]
]:[
 ['/count',[401]],['/server-side?page=1&limit=2',[401]],['/999999999999999',[401]],['/with-messages',[401]]
];
let pass=0,fail=0;
for(const [path,expected] of cases){
 try{const res=await fetch(base+'/v2/api/sellers'+path,{method:'GET',headers:cookie?{Cookie:cookie}:{},cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(12000)});
  if(expected.includes(res.status)){pass++;console.log(`PASS ${res.status} GET ${path}`);}else{fail++;console.log(`FAIL ${res.status} GET ${path}; expected ${expected.join('/')}`);}
 }catch(e){fail++;console.log(`FAIL GET ${path}: ${e?.cause?.code||e?.message||'connection error'}`);}
}
console.log(`BULK170 SAFE HTTP: PASS=${pass} FAIL=${fail}`);if(fail)process.exitCode=1;
