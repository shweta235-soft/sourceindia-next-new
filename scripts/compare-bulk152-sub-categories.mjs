/** Read-only POST /categories parity (does NOT mutate DB). Never invokes legacy write routes. */
import {existsSync} from 'node:fs';import {createServer} from 'node:http';import {createRequire} from 'node:module';import {resolve} from 'node:path';
if(existsSync('.env.local')){try{process.loadEnvFile('.env.local');}catch{console.error('Cannot load .env.local');process.exit(1);}}
const legacy=resolve('legacy/sourceindia-express/compat-app.cjs');let app;
try{app=createRequire(legacy)(legacy);}catch{console.error('Express compat not ready; run npm run setup:legacy:compat');process.exit(1);}
const server=createServer(app);await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes);});
const express=`http://127.0.0.1:${server.address().port}`,next=process.env.BULK152_URL||'http://localhost:3000',p='/v2/api/sub_categories';
const canon=value=>Array.isArray(value)?value.map(canon):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canon(value[k])])):value;
let match=0,diff=0,error=0,total=0,legacyBroken=0;
try{
 const list=await fetch(express+p,{signal:AbortSignal.timeout(20000)}).then(r=>r.json());
 const first=Array.isArray(list)?list.find(r=>Number.isSafeInteger(Number(r.category))&&Number(r.category)>0):null;
 const cases=[[],first?[Number(first.category)]:[]];
 for(const categories of cases){total++;const body=JSON.stringify({categories});
  try{const init={method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(30000)};
   const [a,b]=await Promise.all([fetch(express+p+'/categories',init),fetch(next+p+'/categories',{...init,signal:AbortSignal.timeout(30000)})]);
   const [oldData,newData]=await Promise.all([a.json(),b.json()]);
   if(a.status===b.status&&JSON.stringify(canon(oldData))===JSON.stringify(canon(newData))){match++;console.log('MATCH read-only POST /categories',JSON.stringify(categories),a.status);}
   else if(categories.length===0 && a.status===500 && b.status===200 && Array.isArray(newData) && newData.length===0){legacyBroken++;console.log('LEGACY_BROKEN read-only POST /categories [] Express=500 (invalid SQL IN ()) Next=200 [] — safe behavior preserved');}
   else{diff++;console.log('DIFF read-only POST /categories',JSON.stringify(categories),`Express=${a.status}`,`Next=${b.status}`,`Express rows=${Array.isArray(oldData)?oldData.length:'n/a'}`,`Next rows=${Array.isArray(newData)?newData.length:'n/a'}`);
    if(Array.isArray(oldData)&&Array.isArray(newData)&&oldData.length&&newData.length){const keys=new Set([...Object.keys(oldData[0]),...Object.keys(newData[0])]);for(const k of keys)if(JSON.stringify(canon(oldData[0][k]))!==JSON.stringify(canon(newData[0][k])))console.log(' FIELD',k);}
   }
  }catch(e){error++;console.log('ERROR',e.cause?.code||e.name);}
 }
}catch(e){error++;console.log('ERROR before test',e.cause?.code||e.name);}finally{await new Promise(done=>server.close(done));}
console.log(`BULK152 READ-ONLY POST PARITY MATCH=${match} LEGACY_BROKEN=${legacyBroken} DIFF=${diff} ERROR=${error} TOTAL=${total}`);
console.log('Four authorized writes deferred; no legacy mutation requested.');if(diff||error)process.exitCode=1;
