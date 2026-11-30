/** Compare the original Express API to Next.js. GET-only, no write methods.
 * Need BULK170_NEXT_URL, BULK170_EXPRESS_URL, BULK170_ADMIN_COOKIE.
 * Intentional differences: next requires admin cookie and redacts credentials.
 */
import assert from 'node:assert/strict';
const next=(process.env.BULK170_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const legacy=(process.env.BULK170_EXPRESS_URL||'').replace(/\/+$/,'');
const cookie=process.env.BULK170_ADMIN_COOKIE||'';
const expressCookie=process.env.BULK170_EXPRESS_COOKIE||'';
if(!legacy||!cookie){console.log('BULK170 PARITY: SKIP — set BULK170_EXPRESS_URL and authorized BULK170_ADMIN_COOKIE locally.');process.exit(0);}
const safe=['/count','/designations?status=1','/nature_business','/with-messages','/999999999999999'];
const prune=(v)=>Array.isArray(v)?v.map(prune):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).filter(([k])=>!['password','real_password','remember_token','otp','email_token'].includes(k)).map(([k,x])=>[k,prune(x)])):v;
const canonical=(v)=>JSON.stringify(prune(v));
let match=0,diff=0,errors=0;
for(const endpoint of safe){
 try{
  const [a,b]=await Promise.all([
   fetch(legacy+'/v2/api/sellers'+endpoint,{method:'GET',headers:expressCookie?{Cookie:expressCookie}:{},redirect:'manual',signal:AbortSignal.timeout(20000)}),
   fetch(next+'/v2/api/sellers'+endpoint,{method:'GET',headers:{Cookie:cookie},redirect:'manual',signal:AbortSignal.timeout(20000)})
  ]);
  if(a.status!==b.status){diff++;console.log(`DIFF ${endpoint}: status Express=${a.status} Next=${b.status}`);continue;}
  let x,y;try{[x,y]=await Promise.all([a.json(),b.json()]);}catch{errors++;console.log(`ERROR ${endpoint}: non-JSON result`);continue;}
  if(endpoint==='/with-messages'){x.user_ids?.sort((m,n)=>Number(m)-Number(n));y.user_ids?.sort((m,n)=>Number(m)-Number(n));}
  if(canonical(x)===canonical(y)){match++;console.log(`MATCH ${endpoint}`);}else{diff++;console.log(`DIFF ${endpoint}: JSON response differs (no sensitive row values shown)`);}
 }catch(e){errors++;console.log(`ERROR ${endpoint}: ${e?.cause?.code||e?.name||'request failed'}`);}
}
console.log(`BULK170 PARITY: MATCH=${match} DIFF=${diff} ERROR=${errors} TOTAL=${safe.length}`);
if(diff||errors)process.exitCode=1;
