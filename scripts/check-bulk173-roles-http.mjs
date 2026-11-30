/** BULK173 safe GET-only checks: no authentication secrets and no mutations. */
const root=(process.env.BULK173_NEXT_URL??'http://127.0.0.1:3000').replace(/\/$/,'');
const checks=[
 ['/v2/api/roles',200],
 ['/v2/api/roles/server-side?page=1&limit=2',200],
 ['/v2/api/roles/999999999999999',404],
];
let pass=0,fail=0;
for(const [path,expected] of checks){
 try{
  const resp=await fetch(root+path,{method:'GET',headers:{accept:'application/json'},signal:AbortSignal.timeout(10000)});
  if(resp.status===expected){console.log(`PASS ${expected} GET ${path}`);pass++;}
  else{console.log(`FAIL GET ${path} expected=${expected} actual=${resp.status}`);fail++;}
 }catch(e){console.log(`FAIL GET ${path}: ${e.message}`);fail++;}
}
console.log(`BULK173 SAFE HTTP: PASS=${pass} FAIL=${fail}`);
if(fail)process.exitCode=1;
