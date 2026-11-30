/** BULK149: GET-only parity; intentionally never calls legacy track-open (it writes to DB). */
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
if(existsSync('.env.local'))try{process.loadEnvFile('.env.local');}catch{console.error('Could not load .env.local');process.exit(1);}
const legacy=resolve('legacy/sourceindia-express/compat-app.cjs');
let app;try{app=createRequire(legacy)(legacy);}catch{console.error('Legacy compatibility dependencies unavailable; npm run setup:legacy:compat');process.exit(1);}
const server=createServer(app);await new Promise((done,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',done);});
const oldBase=`http://127.0.0.1:${server.address().port}`,nextBase=process.env.BULK149_URL||'http://localhost:3000';
const prefix='/v2/api/seller_mail_histories';
const tests=[prefix,prefix+'?user_id=1',prefix+'/server-side?page=1&limit=10&sortBy=id&sort=DESC'];
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
let match=0,diff=0,error=0,blocked=0;
async function get(base,path){const r=await fetch(base+path,{signal:AbortSignal.timeout(45000)});const j=await r.json();return {status:r.status,json:j};}
try{
 const grid=await get(oldBase,tests[2]).catch(()=>({json:{}}));
 if(Array.isArray(grid.json?.data)&&grid.json.data.length&&typeof grid.json.data[0].mail_code==='string')tests.push(prefix+'/details/'+encodeURIComponent(grid.json.data[0].mail_code)+'?page=1&limit=10');
 for(const path of tests){
  try{
   const [old,next]=await Promise.all([get(oldBase,path),get(nextBase,path)]);
   if(old.status>=500){blocked++;console.log('LEGACY_BLOCKED',path,`Express=${old.status}`,`Next=${next.status}`);continue;}
   if(old.status===next.status&&isDeepStrictEqual(canonical(old.json),canonical(next.json))){match++;console.log('MATCH',path,old.status);}
   else{diff++;console.log('DIFF',path,`Express=${old.status}`,`Next=${next.status}`,`oldKeys=${Object.keys(old.json||{}).join(',').slice(0,200)}`,`newKeys=${Object.keys(next.json||{}).join(',').slice(0,200)}`);}
  }catch(e){error++;console.log('ERROR',path,e.cause?.code||e.code||e.message||e.name);}
 }
}finally{await new Promise(done=>server.close(done));}
console.log(`BULK149 SAFE GET PARITY MATCH=${match} DIFF=${diff} ERROR=${error} LEGACY_BLOCKED=${blocked} TOTAL=${tests.length}`);
console.log('Open-tracking GET excluded because it changes original database; authorized mutations and outbound mail deferred.');
if(diff||error||blocked)process.exitCode=1;
