const base=(process.env.BULK215_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const checks=[
 '/admin/enquiry-data?action=detail&number=TEST',
 '/admin/enquiry-data?action=open-detail&id=1',
 '/admin/enquiry-data?action=list&view=buyer&page=1&limit=10',
 '/admin/management-data?kind=roles&action=export',
 '/admin/management-data?kind=sub_admin&action=list&page=1&limit=25',
 '/admin/menu-data?kind=shortcut',
];
let pass=0,fail=0;
for (const p of checks) {
 try {
  const response=await fetch(base+p,{method:'GET',redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(response.status===401){pass++;console.log('PASS '+p+' HTTP 401 (anonymous)');}
  else {fail++;console.error('FAIL '+p+' HTTP '+response.status+' (expected 401)');}
 }catch(err){fail++;console.error('ERROR '+p+' '+(err?.cause?.code||err?.message||err));}
}
console.log(`BULK215 ANON HTTP PASS=${pass} FAIL=${fail} TOTAL=${checks.length}; no credentials, writes or Express calls. NOT authenticated parity.`);
if(fail)process.exitCode=1;
