// Read-only parity; never POST/PUT/PATCH/DELETE, and never print PII.
const next=(process.env.BULK168_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const express=(process.env.BULK168_EXPRESS_URL||'').replace(/\/+$/,'');
const cookie=process.env.BULK168_ADMIN_COOKIE||'';
if(!express||!cookie){console.log('BULK168 PARITY SKIP: set BULK168_EXPRESS_URL and BULK168_ADMIN_COOKIE locally (never share the cookie).');process.exit(0);}
const cases=['/count','/999999999999999'];
if(process.env.BULK168_USER_ID&&/^[1-9]\d{0,14}$/.test(process.env.BULK168_USER_ID))cases.push('/get-buyer-sourcing-interests?user_id='+process.env.BULK168_USER_ID);
let match=0,diff=0,errors=0;
function canonical(x){if(Array.isArray(x))return x.map(canonical);if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)]));return x;}
for(const suffix of cases){
 try{
  const path='/v2/api/buyers'+suffix;
  const options=(headers)=>({method:'GET',headers,redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(12000)});
  const [a,b]=await Promise.all([fetch(express+path,options({})),fetch(next+path,options({Cookie:cookie}))]);
  const [x,y]=await Promise.all([a.json(),b.json()]);
  const safe=(obj)=>suffix==='/count'?obj:suffix.includes('sourcing-interests')?obj:{message:obj?.message};
  if(a.status===b.status&&JSON.stringify(canonical(safe(x)))===JSON.stringify(canonical(safe(y)))){match++;console.log('MATCH '+suffix);}
  else{diff++;console.log(`DIFF ${suffix}: Express ${a.status}, Next ${b.status} (response values withheld)`);}
 }catch(e){errors++;console.log('ERROR '+suffix+': '+(e?.cause?.code||e?.message||'unknown'));}
}
console.log(`BULK168 READ-ONLY PARITY: MATCH=${match} DIFF=${diff} ERROR=${errors} TOTAL=${cases.length}`);
if(diff||errors)process.exitCode=1;
