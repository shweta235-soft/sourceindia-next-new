/** Express/Next read-only comparison. Never run cron (legacy GET sends actual email). */
const next=(process.env.BULK172_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const express=(process.env.BULK172_EXPRESS_URL||'').replace(/\/+$/,'');
const adminCookie=process.env.BULK172_ADMIN_COOKIE||'';
const expressCookie=process.env.BULK172_EXPRESS_COOKIE||'';
if(!express||!adminCookie){console.log('BULK172 PARITY: SKIP — set BULK172_EXPRESS_URL and authorized BULK172_ADMIN_COOKIE locally.');process.exit(0);}
const checks=['/get-email-template','/get-email-template?notcomplete=0'];
// Express serializes BLOB as {type:Buffer,data:[...]}; ignore prototype and object key order.
const normalized=(v)=>Array.isArray(v)?v.map(normalized):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,normalized(x)])):v;
let match=0,diff=0,error=0;
for(const p of checks){
 try{
  const opts=(cookie)=>({method:'GET',headers:cookie?{Cookie:cookie}:{},redirect:'manual',signal:AbortSignal.timeout(20000)});
  const [legacy,native]=await Promise.all([fetch(express+'/v2/api/sellers'+p,opts(expressCookie)),fetch(next+'/v2/api/sellers'+p,opts(adminCookie))]);
  if(legacy.status!==native.status){diff++;console.log(`DIFF ${p}: HTTP ${legacy.status} vs ${native.status}`);continue;}
  const [l,r]=await Promise.all([legacy.json(),native.json()]);
  if(JSON.stringify(normalized(l))===JSON.stringify(normalized(r))){match++;console.log(`MATCH ${p}`);}else{diff++;console.log(`DIFF ${p}: response JSON differs (private content not printed)`);}
 }catch(e){error++;console.log(`ERROR ${p}: ${e?.cause?.code||e?.name||'request failed'}`);}
}
console.log(`BULK172 PARITY: MATCH=${match} DIFF=${diff} ERROR=${error} TOTAL=${checks.length}`);
if(diff||error)process.exitCode=1;
