/** BULK151 GET-only Express vs Next parity. Never invokes POST/PUT/PATCH/DELETE. */
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
if(existsSync('.env.local')){try{process.loadEnvFile('.env.local');}catch{console.error('Cannot load .env.local');process.exit(1);}}
const legacy=resolve('legacy/sourceindia-express/compat-app.cjs');
let app;try{app=createRequire(legacy)(legacy);}catch{console.error('Express compat app not ready; run npm run setup:legacy:compat');process.exit(1);}
const server=createServer(app);await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes);});
const express=`http://127.0.0.1:${server.address().port}`;
const next=process.env.BULK151_URL||'http://localhost:3000',prefix='/v2/api/sub_categories';
const cases=[prefix,prefix+'/count',prefix+'/server-side?page=1&limit=10&sortBy=id&sort=DESC',prefix+'/product-bar-graph',prefix+'/seller-bar-graph'];
const canon=value=>Array.isArray(value)?value.map(canon):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canon(value[k])])):value;
let match=0,diff=0,error=0;
try{
 const r=await fetch(express+prefix,{signal:AbortSignal.timeout(20000)}).then(x=>x.json()).catch(()=>[]);
 if(Array.isArray(r)&&r.length){
  const found=r.find(x=>Number.isSafeInteger(Number(x.id))&&Number(x.id)>0);
  if(found){cases.push(prefix+'/'+found.id);if(Number.isSafeInteger(Number(found.category))){cases.push(prefix+'/category/'+found.category);cases.push(prefix+'/category-all/'+found.category);}}
 }
 for(const path of cases){
  try{
   const [a,b]=await Promise.all([fetch(express+path,{signal:AbortSignal.timeout(30000)}),fetch(next+path,{signal:AbortSignal.timeout(30000)})]);
   const [left,right]=await Promise.all([a.json(),b.json()]);
   if(a.status===b.status&&JSON.stringify(canon(left))===JSON.stringify(canon(right))){match++;console.log('MATCH',path,a.status);}
   else{
    diff++;console.log('DIFF',path,`Express=${a.status}`,`Next=${b.status}`);
    const keys=new Set([...Object.keys(left??{}),...Object.keys(right??{})]);
    for(const k of [...keys].slice(0,15))if(JSON.stringify(canon(left?.[k]))!==JSON.stringify(canon(right?.[k])))console.log('  FIELD',k,`types=${typeof left?.[k]}/${typeof right?.[k]}`);
   }
  }catch(e){error++;console.log('ERROR',path,e.cause?.code||e.code||e.name);}
 }
}finally{await new Promise(done=>server.close(done));}
console.log(`BULK151 GET PARITY: MATCH=${match} DIFF=${diff} ERROR=${error} TOTAL=${cases.length}`);
console.log('Part1 POST and bulk DELETE authorized writes deferred to final combined testing.');
if(diff||error)process.exitCode=1;
