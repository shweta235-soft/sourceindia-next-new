/** BULK204: GET only, anonymous responses; no POST/PUT/PATCH/DELETE. */
const root=(process.env.BULK204_NEXT_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const checks=[
 ['/v2/api/buyers/',401],
 ['/v2/api/buyers/999999999999999',401],
 ['/v2/api/categories/999999999999999',404],
 ['/v2/api/categories/category-item?is_home=1',200],
 ['/v2/api/categories/item-category?slug=bulk204-nonexistent-category-xyz',404],
];
let pass=0,fail=0;
for(const [path,expected] of checks){try{
 const r=await fetch(root+path,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'accept':'application/json'}});
 if(r.status===expected){console.log(`PASS GET ${path}: ${r.status}`);pass++;}
 else {console.log(`FAIL GET ${path}: got ${r.status}, expected ${expected}`);fail++;}
}catch(e){console.log(`FAIL GET ${path}: ${e.message}`);fail++;}}
console.log(`BULK204 SAFE HTTP: ${pass}/${checks.length} PASS; no credentials, response bodies, uploads, emails or writes.`);
if(fail)process.exitCode=1;
