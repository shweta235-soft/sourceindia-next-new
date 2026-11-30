/** BULK150 private GET parity. Requires separately provided admin cookie or isolated-QA read token.
 * Legacy responses contain password hashes: keep them in memory only; never print or write them.
 * The native API deliberately strips credential fields, so comparisons use a sanitized projection.
 */
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
if(existsSync('.env.local'))try{process.loadEnvFile('.env.local');}catch{console.error('Could not load local environment.');process.exit(1);}
const cookie=process.env.BULK150_ADMIN_COOKIE??'';
const token=process.env.BULK150_QA_READ_TOKEN??'';
if(!cookie&&!token){
 console.log('BULK150 PRIVATE GET PARITY: SKIPPED — set BULK150_ADMIN_COOKIE or isolated BULK150_QA_READ_TOKEN locally.');
 console.log('Do not paste administrator session cookies or tokens into chat or commit them.');
 console.log('Run: node scripts/check-bulk150-sub-admin-http.mjs for anonymous-denial verification.');
 process.exit(0);
}
const headers=cookie?{Cookie:cookie}:{Authorization:'Bearer '+token};
const legacy=resolve('legacy/sourceindia-express/compat-app.cjs');
let app;try{app=createRequire(legacy)(legacy);}catch{console.log('Legacy Express dependencies missing; set up compatibility app first.');process.exit(1);}
const server=createServer(app);
await new Promise((ok,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',ok);});
const source='http://127.0.0.1:'+server.address().port;
const native=process.env.BULK150_URL||'http://localhost:3000';
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
function scrub(v){
 if(Array.isArray(v))return v.map(scrub);
 if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).filter(([k])=>!['password','remember_token'].includes(k)).map(([k,val])=>[k,scrub(val)]));
 return v;
}
let match=0,diff=0,error=0;let pathList=['/v2/api/sub_admin/count','/v2/api/sub_admin/server-side?page=1&limit=10&sortBy=id&sort=DESC','/v2/api/sub_admin'];
try{
 const list=await fetch(source+'/v2/api/sub_admin',{signal:AbortSignal.timeout(15000)}).then(r=>r.json()).catch(()=>null);
 if(Array.isArray(list)&&list[0]?.id)pathList.push('/v2/api/sub_admin/'+encodeURIComponent(list[0].id));
 for(const path of pathList){
  try{
   const [a,b]=await Promise.all([fetch(source+path,{signal:AbortSignal.timeout(15000)}),fetch(native+path,{headers,signal:AbortSignal.timeout(15000)})]);
   if(a.status!==200||b.status!==200){error++;console.log('NOT VERIFIED',path,'Express status',a.status,'Next status',b.status);continue;}
   const [old,now]=await Promise.all([a.json(),b.json()]);
   const ok=JSON.stringify(canonical(scrub(old)))===JSON.stringify(canonical(now));
   if(ok){match++;console.log('MATCH sanitized',path,'200');}else{diff++;console.log('DIFF sanitized',path,'200 — private data withheld');}
  }catch(e){error++;console.log('ERROR',path,e.cause?.code||e.code||e.name);}
 }
}finally{await new Promise(ok=>server.close(ok));}
console.log(`BULK150 PRIVATE GET PROJECTION MATCH=${match} DIFF=${diff} ERROR=${error} TOTAL=${pathList.length}`);
console.log('Sensitive legacy credential fields intentionally excluded; this is NOT byte-exact Express parity.');
if(diff||error)process.exitCode=1;
