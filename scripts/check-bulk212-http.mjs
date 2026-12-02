const root=(process.env.BULK212_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const checks=[
 '/admin/enquiry-data?action=counts',
 '/admin/mail-history-data?action=list&page=1&limit=25',
 '/admin/management-data?kind=roles&action=list',
 '/admin/member-data?kind=sellers&action=messages',
 '/admin/member-data?kind=buyers&action=sourcing&id=999999999',
 '/admin/menu-data?kind=front',
 '/admin/report-data?action=options&source=countries',
];
let pass=0, fail=0;
for(const route of checks){
 try{const res=await fetch(root+route,{redirect:'manual',signal:AbortSignal.timeout(10000)});
  if(res.status===401){pass++;console.log(`PASS ${route}: anonymous HTTP 401`);}
  else {fail++;console.error(`FAIL ${route}: expected 401, got ${res.status}`);}
 }catch(e){fail++;console.error(`ERROR ${route}: ${e.cause?.code||e.message}`);}
}
console.log(`BULK212 ANON ADMIN GET: PASS=${pass} FAIL=${fail} TOTAL=${checks.length}; no credentials or writes. Not authenticated/live parity.`);
if(fail)process.exitCode=1;
