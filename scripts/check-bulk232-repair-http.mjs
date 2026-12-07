/** BULK232 repair: anonymous read-only guard checks, localhost only. */
const base=new URL(process.env.BULK232_NEXT_URL||'http://127.0.0.1:3000');
if(base.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(base.hostname)||base.pathname!=='/'||base.username||base.password||base.search||base.hash)throw Error('BULK232 repair only accepts localhost HTTP');
const paths=[['countries','/admin/report-data?action=options&source=countries'],['site-settings','/admin/site-settings-data']];
let pass=0,fail=0;
for(const [name,path] of paths){try{const r=await fetch(new URL(path,base),{method:'GET',redirect:'manual',headers:{accept:'application/json'},signal:AbortSignal.timeout(12000)});if(r.status===401){pass++;console.log(`PASS ${name}: anonymous 401`);}else{fail++;console.error(`FAIL ${name}: expected anonymous 401, HTTP ${r.status}`);}}catch(e){fail++;console.error(`FAIL ${name}: ${e instanceof Error?e.name:'request error'}`);}}
console.log(`BULK232 REPAIR ANON: PASS=${pass} FAIL=${fail} TOTAL=2; authorized 200 checks pending`);if(fail)process.exitCode=1;