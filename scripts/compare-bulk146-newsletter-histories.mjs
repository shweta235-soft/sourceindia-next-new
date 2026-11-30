/** Read-only Express vs Next.js parity. No writes, emails, or uploads. */
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
if(existsSync('.env.local'))try{process.loadEnvFile('.env.local');}catch{console.error('Cannot load .env.local');process.exit(1);}
const legacy=resolve('legacy/sourceindia-express/compat-app.cjs');
let app;try{app=createRequire(legacy)(legacy);}catch{console.error('Legacy dependencies missing: npm run setup:legacy:compat');process.exit(1);}
const server=createServer(app);
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
const oldBase=`http://127.0.0.1:${server.address().port}`;
const newBase=process.env.BULK146_URL||'http://localhost:3000';
const paths=['/v2/api/newsletter_histories/count','/v2/api/newsletter_histories/count?newsLatter_id=1','/v2/api/newsletter_histories/server-side?page=1&limit=10&sortBy=id&sort=DESC','/v2/api/newsletter_histories/server-side?page=1&limit=10&sortBy=id&sort=DESC&newsLatter_id=1'];
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
let match=0,diff=0,error=0;
try{for(const path of paths){try{
 const [a,b]=await Promise.all([fetch(oldBase+path,{signal:AbortSignal.timeout(15000)}),fetch(newBase+path,{signal:AbortSignal.timeout(15000)})]);
 const [left,right]=await Promise.all([a.json(),b.json()]);
 if(a.status===b.status&&JSON.stringify(canonical(left))===JSON.stringify(canonical(right))){match++;console.log('MATCH',path,a.status);}else{diff++;console.log('DIFF',path,`Express=${a.status}`,`Next=${b.status}`);console.log('Express:',JSON.stringify(left).slice(0,2500));console.log('Next:',JSON.stringify(right).slice(0,2500));}
 }catch(e){error++;console.log('ERROR',path,e.cause?.code||e.message);}}}finally{await new Promise(ok=>server.close(ok));}
console.log(`BULK146 GET PARITY RESULTS: MATCH=${match} DIFF=${diff} ERROR=${error} TOTAL=${paths.length}`);
if(diff||error)process.exitCode=1;
