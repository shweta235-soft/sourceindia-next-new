// BULK162 safe HTTP: GET only, no changes to any database.
const base=process.env.BULK162_NEXT_URL??'http://127.0.0.1:3000';
const paths=['/v2/api/item_sub_category/count','/v2/api/item_sub_category/server-side?page=1&limit=2','/v2/api/item_sub_category/999999999999999'];
let pass=0;let fail=0;
for(const path of paths){try{const r=await fetch(new URL(path,base),{method:'GET',redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'cache-control':'no-cache'}});const body=await r.text();const ok=r.status>=200&&r.status<500&&r.headers.get('content-type')?.includes('json')&&body.length>0;console.log(`${ok?'PASS':'FAIL'} ${r.status} GET ${path}`);ok?pass++:fail++;}catch(e){console.error('FAIL GET',path,e.message);fail++;}}
console.log(`BULK162 SAFE HTTP: PASS=${pass} FAIL=${fail}`);if(fail)process.exitCode=1;
