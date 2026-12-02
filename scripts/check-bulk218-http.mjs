// BULK218 — unauthenticated, same-host GET only; no credentials, writes, legacy backend.
const value=process.env.BULK218_NEXT_URL || 'http://127.0.0.1:3000';
const origin=new URL(value);
if(!['http:','https:'].includes(origin.protocol)||!['127.0.0.1','localhost','::1'].includes(origin.hostname)){
  console.error('Refusing non-loopback target');process.exit(2);
}
const checks=[
 ['/admin/submission-data?kind=registrations&action=export','Registrations export'],
 ['/admin/user-history-data?action=list&page=1&limit=25','User History list'],
 ['/admin/submission-data?kind=contacts','Contacts list'],
 ['/admin/submission-data?kind=emails','Emails list'],
 ['/admin/submission-data?kind=membership_plan','Membership Plan list'],
 ['/admin/support-data?action=tickets&export=1','Tickets export'],
 ['/admin/support-data?action=categories','Ticket category options'],
 ['/admin/support-data?action=buyers','Buyer options'],
];
let pass=0,fail=0;
for(const [path,name] of checks){try{
 const response=await fetch(new URL(path,origin),{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(response.status===401){pass++;console.log('PASS '+name+': anonymous HTTP 401');}
 else {fail++;console.log('FAIL '+name+': HTTP '+response.status+' (expected 401)');}
}catch(error){fail++;console.log('ERROR '+name+': '+String(error instanceof Error?error.message:error));}}
console.log(`BULK218 ANON HTTP: PASS=${pass} FAIL=${fail} TOTAL=${checks.length}; no writes or credentials.`);
if(fail)process.exitCode=1;
