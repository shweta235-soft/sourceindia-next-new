const root=(process.env.BULK174_NEXT_URL??'http://127.0.0.1:3000').replace(/\/$/,'');
const cases=[['/v2/api/categories/count',200],['/v2/api/categories/server-side?page=1&limit=2',200],['/v2/api/categories/999999999999999',404]];let pass=0,fail=0;
for(const [path,status] of cases){try{const r=await fetch(root+path,{method:'GET',signal:AbortSignal.timeout(12000)});if(r.status===status){console.log(`PASS ${status} GET ${path}`);pass++;}else{console.log(`FAIL GET ${path}: expected ${status}, actual ${r.status}`);fail++;}}catch(e){console.log(`FAIL GET ${path}: ${e.message}`);fail++;}}
console.log(`BULK174 SAFE HTTP: PASS=${pass} FAIL=${fail}`);if(fail)process.exitCode=1;
