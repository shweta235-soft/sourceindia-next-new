const origin=process.env.BULK220_NEXT_URL||'http://127.0.0.1:3000';
let server;
try{server=new URL(origin);if(!['127.0.0.1','localhost','::1','[::1]'].includes(server.hostname)||!['http:','https:'].includes(server.protocol))throw new Error('Local-only URL required');}
catch(e){console.error('BULK220: '+e.message);process.exit(1);}
const tests=[
 ['User History default list','/admin/user-history-data?action=list&page=1&limit=25'],
 ['User History step-filter legacy fallback','/admin/user-history-data?action=list&page=1&limit=25&mail_type=active_seller'],
 ['Contacts list','/admin/submission-data?kind=contacts&page=1&limit=25'],
 ['Contacts export','/admin/submission-data?kind=contacts&action=export'],
 ['Emails list','/admin/submission-data?kind=emails&page=1&limit=25'],
 ['Emails detail','/admin/submission-data?kind=emails&action=detail&id=1'],
 ['Membership list','/admin/submission-data?kind=membership_plan&page=1&limit=25'],
 ['Membership detail','/admin/submission-data?kind=membership_plan&action=detail&id=1'],
 ['Membership export','/admin/submission-data?kind=membership_plan&action=export'],
];
let pass=0,fail=0;
for(const [name,path] of tests){
 try{const r=await fetch(new URL(path,server),{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});
  if(r.status===401){pass++;console.log(`PASS ${name}: anonymous HTTP 401`);}else{fail++;console.error(`FAIL ${name}: expected 401, got ${r.status}`);}
 }catch(e){fail++;console.error(`FAIL ${name}: ${e?.cause?.code||e?.message||String(e)}`);}
}
console.log(`BULK220 ANON ADMIN GET: PASS=${pass} FAIL=${fail} TOTAL=${tests.length}; no credentials/writes. NOT authenticated parity.`);
process.exitCode=fail?1:0;
