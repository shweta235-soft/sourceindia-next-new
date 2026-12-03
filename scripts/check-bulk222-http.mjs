const base=(process.env.BULK222_NEXT_URL??'http://127.0.0.1:3000').replace(/\/$/,'');
const read=[
 '/api/account/session','/api/account/enquiries?view=list','/api/account/enquiry-directory?view=open',
 '/api/account/lead-inbox?view=list','/api/account/products','/api/account/sourcing-interest'
];
const deniedWrite=[
 {path:'/api/account/change-password',body:{oldPassword:'x',newPassword:'x',confirmPassword:'x'}},
 {path:'/api/account/enquiries',body:{number:'INVALID',message:'test'}},
 {path:'/api/account/sourcing-interest',body:{categoryId:1,ids:[1],action:'add'}},
];
let pass=0,fail=0;
for(const endpoint of read){try{const response=await fetch(base+endpoint,{signal:AbortSignal.timeout(12000),redirect:'manual'});const ok=response.status===401;console.log(`${ok?'PASS':'FAIL'} GET ${endpoint}: ${response.status}`);ok?pass++:fail++;await response.body?.cancel();}catch(e){console.log(`FAIL GET ${endpoint}: ${e.message}`);fail++;}}
// Denied POST only: no Bearer, no authorized writes. Native routes verify auth before reading bodies.
for(const item of deniedWrite){try{const response=await fetch(base+item.path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(item.body),signal:AbortSignal.timeout(12000),redirect:'manual'});const ok=response.status===401;console.log(`${ok?'PASS':'FAIL'} DENIED POST ${item.path}: ${response.status}`);ok?pass++:fail++;await response.body?.cancel();}catch(e){console.log(`FAIL DENIED POST ${item.path}: ${e.message}`);fail++;}}
console.log(`BULK222 ANON HTTP: PASS=${pass} FAIL=${fail} TOTAL=${pass+fail}; NO authorized writes; NOT functional/live parity.`);
if(fail)process.exitCode=1;
