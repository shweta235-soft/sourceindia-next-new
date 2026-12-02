// Anonymous GET boundary check. No credentials, writes or remote Express server.
const origin=(process.env.BULK213_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const paths=[
 '/admin/enquiry-data?action=counts',
 '/admin/mail-history-data?action=list&page=1&limit=25',
 '/admin/mail-history-data?action=detail&code=TEST&page=1&limit=25',
 '/admin/management-data?kind=sub_admin&action=options',
 '/admin/member-data?kind=sellers&action=messages',
 '/admin/menu-data?kind=front',
 '/admin/report-data?action=options&source=states',
 '/admin/report-data?action=options&source=cities&parent=1',
];
let pass=0,fail=0;
for(const path of paths){
 try{const response=await fetch(origin+path,{cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(7000)});
  if(response.status!==401){console.error(`FAIL ${path}: HTTP ${response.status} expected 401`);fail++;}
  else{console.log(`PASS ${path}: HTTP 401 anonymous`);pass++;}
 }catch(e){console.error(`FAIL ${path}: ${e.message}`);fail++;}
}
console.log(`BULK213 ANON HTTP PASS=${pass} FAIL=${fail} TOTAL=${paths.length}; no writes, credentials or Express calls.`);
if(fail)process.exitCode=1;
