// Anonymous safe GET only. Existing admin signed-cookie 401 boundary must remain intact.
const base=(process.env.BULK211_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const paths=[
 '/admin/site-settings-data',
 '/admin/submission-data?kind=registrations&page=1&limit=25',
 '/admin/support-data?action=tickets&page=1&limit=25',
 '/admin/user-activity-data?action=counts',
 '/admin/user-history-data?action=countries',
];
let pass=0,fail=0;
for(const path of paths){
 try{
  const response=await fetch(base+path,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(10000),headers:{'Accept':'application/json'}});
  if(response.status===401){pass++;console.log(`PASS ${path}: HTTP 401`);}else {fail++;console.log(`FAIL ${path}: HTTP ${response.status}, expected anonymous 401`);}
 }catch(error){fail++;console.log(`FAIL ${path}: ${error?.cause?.code || error?.message || error}`);}
}
console.log(`BULK211 ANON ADMIN HTTP PASS=${pass} FAIL=${fail} TOTAL=${paths.length}. No credentials or writes.`);
if(fail)process.exitCode=1;
