/** BULK224 safe unauthenticated read boundary checks. No writes/credentials. */
const root=(process.env.BULK224_NEXT_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const routes=["/admin/circular-data?action=list","/admin/enquiry-data?action=list&view=dashboard","/admin/mail-history-data?action=list","/admin/management-data?kind=roles&action=list","/admin/member-data?kind=buyers&action=list","/admin/menu-data?kind=front","/admin/report-data?action=options&source=countries","/admin/site-settings-data?","/admin/submission-data?kind=contacts","/admin/support-data?action=tickets","/admin/user-history-data?action=list"];
let passed=0,failed=0;
for(const route of routes){
 try{
  const response=await fetch(root+route,{redirect:'manual',signal:AbortSignal.timeout(12000)});
  if(response.status===401){passed++;console.log('PASS '+route+': anonymous HTTP 401');}
  else {failed++;console.error('FAIL '+route+': expected 401, got '+response.status);}
 }catch(e){failed++;console.error('FAIL '+route+': '+(e instanceof Error?e.message:e));}
}
console.log('BULK224 ANON HTTP: PASS='+passed+' FAIL='+failed+' TOTAL='+routes.length+'; no credentials, writes, uploads or emails. NOT authenticated parity.');
if(failed)process.exitCode=1;
