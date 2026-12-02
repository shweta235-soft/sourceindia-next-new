/** Anonymous-only safe HTTP check. Never calls mutating legacy GETs or sends writes. */
const root=(process.env.BULK200_NEXT_URL??'http://127.0.0.1:3000').replace(/\/$/,'');
const u=new URL(root);
if(u.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.pathname!=='/'||u.search||u.hash||u.username||u.password)
 throw Error('Only a local loopback Next.js origin is accepted.');
const tests=[
 ['GET','/v2/api/keywords/all?bulk200_sync=1',403],
 ['GET','/v2/api/keywords/not-a-number',400],
 ['POST','/v2/api/categories/',403],
 ['GET','/v2/api/sellers/sendmail-cron',403]
];
if(process.env.BULK200_KEYWORD_SYNC_ENABLED==='YES'||process.env.BULK200_CATEGORY_CREATE_ENABLED==='YES'||process.env.BULK200_MAIL_CRON_ENABLED==='YES')
 throw Error('Disable all BULK200 QA write feature flags before anonymous smoke test.');
let pass=0;
for(const [method,path,expected] of tests){
 const response=await fetch(new URL(path,root),{method,redirect:'manual',headers:method==='POST'?{'content-type':'application/json'}:{},signal:AbortSignal.timeout(9000)});
 const matched=response.status===expected;console.log(`${matched?'PASS':'FAIL'} ${method} ${path}: ${response.status} (expected ${expected})`);if(matched)pass++;
}
console.log(`BULK200 SAFE HTTP: ${pass}/${tests.length} PASS; no emails, uploads or DB writes triggered.`);
if(pass!==tests.length)process.exitCode=1;
