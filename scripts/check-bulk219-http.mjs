/** Safe anonymous GET-only probes; no credentials or writes. */
const base=(process.env.BULK219_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const checks=[
 ['User History grid (retained)', '/admin/user-history-data?action=list&page=1&limit=25'],
 ['Contacts grid','/admin/submission-data?kind=contacts&page=1&limit=25'],
 ['Contacts export','/admin/submission-data?kind=contacts&action=export'],
 ['Emails grid','/admin/submission-data?kind=emails&page=1&limit=25'],
 ['Emails detail','/admin/submission-data?kind=emails&action=detail&id=1'],
 ['Membership grid','/admin/submission-data?kind=membership_plan&page=1&limit=25'],
 ['Membership detail','/admin/submission-data?kind=membership_plan&action=detail&id=1'],
 ['Membership export','/admin/submission-data?kind=membership_plan&action=export']
];
let pass=0,fail=0;
for(const [name,path] of checks){
 try {
  const res=await fetch(base+path,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});
  if(res.status===401){pass++;console.log(`PASS ${name}: anonymous HTTP 401`)}
  else{fail++;console.log(`FAIL ${name}: HTTP ${res.status} expected 401`)}
 }catch(e){fail++;console.log(`ERROR ${name}: ${e?.cause?.code??e?.name??'fetch failed'}`)}
}
console.log(`BULK219 ANON GET: PASS=${pass} FAIL=${fail} TOTAL=${checks.length}; no writes/credentials; NOT authenticated parity.`);
if(fail)process.exitCode=1;
