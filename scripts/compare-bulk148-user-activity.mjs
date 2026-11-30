/** BULK148 GET-only Express/Next response parity; no writes. */
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
if(existsSync('.env.local'))try{process.loadEnvFile('.env.local')}catch{console.error('Cannot load .env.local');process.exit(1)}
const legacy=resolve('legacy/sourceindia-express/compat-app.cjs');
let app;try{app=createRequire(legacy)(legacy)}catch(e){console.error('Legacy setup unavailable:',e.message);process.exit(1)}
const server=createServer(app);
await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes)});
const original=`http://127.0.0.1:${server.address().port}`;
const next=process.env.BULK148_URL||'http://localhost:3000';
const cases=['/v2/api/user_activity','/v2/api/user_activity/count','/v2/api/user_activity/server-side?page=1&limit=10&sortBy=id&sort=DESC'];
const normalize=v=>Array.isArray(v)?v.map(normalize):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalize(v[k])])):v;
let match=0,diff=0,error=0;
try{
 const result=await fetch(original+'/v2/api/user_activity',{signal:AbortSignal.timeout(20000)});
 const rows=await result.json();if(Array.isArray(rows)&&rows.length&&Number.isSafeInteger(Number(rows[0].user_id)))cases.push('/v2/api/user_activity/user_id/'+rows[0].user_id);
 else cases.push('/v2/api/user_activity/user_id/1');
 for(const path of cases){
  try{
   const [a,b]=await Promise.all([fetch(original+path,{signal:AbortSignal.timeout(20000)}),fetch(next+path,{signal:AbortSignal.timeout(20000)})]);
   const [left,right]=await Promise.all([a.json(),b.json()]);
   if(a.status===b.status&&JSON.stringify(normalize(left))===JSON.stringify(normalize(right))){match++;console.log('MATCH',path,a.status)}
   else{diff++;console.log('DIFF',path,`Express=${a.status}`,`Next=${b.status}`);
    if(Array.isArray(left)&&Array.isArray(right)){console.log(' lengths:',left.length,right.length);console.log(' first:',JSON.stringify(left[0]).slice(0,700),JSON.stringify(right[0]).slice(0,700));}
    else for(const key of new Set([...Object.keys(left??{}),...Object.keys(right??{})]))if(JSON.stringify(normalize(left?.[key]))!==JSON.stringify(normalize(right?.[key])))console.log(' FIELD',key,'Express:',JSON.stringify(left?.[key])?.slice(0,700),'Next:',JSON.stringify(right?.[key])?.slice(0,700));
   }
  }catch(e){error++;console.log('ERROR',path,e.cause?.code||e.message)}
 }
}finally{await new Promise(done=>server.close(done))}
console.log(`BULK148 GET PARITY: MATCH=${match} DIFF=${diff} ERROR=${error} TOTAL=${cases.length}`);
console.log('Read-only module: original Express defines no write routes.');
if(diff||error)process.exitCode=1;
