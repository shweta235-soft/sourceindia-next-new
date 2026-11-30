/** Compare only GET responses. Does not write to DB or invoke emails. */
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
if(existsSync('.env.local'))try{process.loadEnvFile('.env.local')}catch{console.error('Cannot load .env.local');process.exit(1)}
const legacy=resolve('legacy/sourceindia-express/compat-app.cjs');
let app;try{app=createRequire(legacy)(legacy)}catch(error){console.error('Legacy dependencies missing; npm run setup:legacy:compat',error?.message);process.exit(1)}
const server=createServer(app);
await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes)});
const source=`http://127.0.0.1:${server.address().port}`;
const native=process.env.BULK147_URL||'http://localhost:3000';
const cases=['/v2/api/registrations','/v2/api/registrations/count','/v2/api/registrations/server-side?page=1&limit=10&sortBy=id&sort=DESC'];
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
let match=0,diff=0,error=0;
try{
 for(const path of cases){
  try{
   const [old,now]=await Promise.all([fetch(source+path,{signal:AbortSignal.timeout(20000)}),fetch(native+path,{signal:AbortSignal.timeout(20000)})]);
   const [a,b]=await Promise.all([old.json(),now.json()]);
   if(old.status===now.status&&JSON.stringify(canonical(a))===JSON.stringify(canonical(b))){match++;console.log('MATCH',path,old.status)}
   else{diff++;console.log('DIFF',path,`Express=${old.status}`,`Next=${now.status}`);
    if(Array.isArray(a)&&Array.isArray(b)){console.log('  array lengths:',a.length,b.length);if(a.length&&b.length)console.log('  first record Express:',JSON.stringify(a[0]).slice(0,700),'Next:',JSON.stringify(b[0]).slice(0,700));}
    else for(const key of new Set([...Object.keys(a??{}),...Object.keys(b??{})]))if(JSON.stringify(canonical(a?.[key]))!==JSON.stringify(canonical(b?.[key])))console.log('  FIELD',key,'Express:',JSON.stringify(a?.[key])?.slice(0,700),'Next:',JSON.stringify(b?.[key])?.slice(0,700));
   }
  }catch(e){error++;console.log('ERROR',path,e?.cause?.code||e?.message)}
 }
}finally{await new Promise(done=>server.close(done))}
console.log(`BULK147 GET PARITY RESULTS: MATCH=${match} DIFF=${diff} ERROR=${error} TOTAL=${cases.length}`);
console.log('Authorized write parity deferred to final combined testing.');
if(diff||error)process.exitCode=1;
