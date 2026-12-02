// BULK217: anonymous-only GET checks. No credentials, writes, legacy backend or sensitive output.
const raw=process.env.BULK217_NEXT_URL||'http://127.0.0.1:3000';
const base=new URL(raw);
if(!['localhost','127.0.0.1','::1'].includes(base.hostname)||!['http:','https:'].includes(base.protocol)) {
 console.error('Refusing non-loopback test target.'); process.exit(2);
}
const checks=[
 ['/admin/support-data?action=tickets&page=1&limit=25','Support tickets grid'],
 ['/admin/support-data?action=detail&id=1','Support ticket detail'],
 ['/admin/support-data?action=ticket_categories&page=1&limit=25','Support ticket categories'],
 ['/admin/submission-data?kind=registrations&page=1&limit=25','Registration grid'],
 ['/admin/submission-data?kind=registrations&action=export','Registration export (legacy retained)'],
 ['/admin/user-history-data?action=list&page=1&limit=25','User History grid (legacy retained)'],
 ['/admin/user-history-data?action=export','User History native export'],
 ['/admin/site-settings-data','Private settings'],
];
let pass=0,fail=0;
for(const [path,name] of checks){try{
 const response=await fetch(new URL(path,base),{method:'GET',redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(response.status!==401){fail++;console.log('FAIL '+name+': HTTP '+response.status+' expected 401');}
 else {pass++;console.log('PASS '+name+': anonymous HTTP 401');}
}catch(error){fail++;console.log('ERROR '+name+': '+(error instanceof Error?error.message:String(error)));}}
console.log(`BULK217 ANON HTTP: PASS=${pass} FAIL=${fail} TOTAL=${checks.length}; no writes or credentials.`);
if(fail)process.exitCode=1;
