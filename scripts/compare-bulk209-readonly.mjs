/** Optional Express vs Next comparison of safe GETs; 5000 not required for normal smoke. */
import {readFileSync} from 'node:fs';
import net from 'node:net';
import {loadBatch,approvedProbes,assertSafeProbe,loopbackOrigin} from './bulk209-contract.mjs';
const data=JSON.parse(readFileSync('migration/reports/bulk203-master-cutover-audit.json','utf8'));
const probes=approvedProbes(loadBatch(data));
if(probes.length!==8)throw Error('BULK209 expects exactly eight safe GET comparisons.');
if(!process.env.BULK209_EXPRESS_URL){console.log(`BULK209 READ-ONLY PARITY: MATCH=0 DIFF=0 SKIP=${probes.length} ERROR=0. Express origin not configured.`);process.exit(0);}
const old=loopbackOrigin(process.env.BULK209_EXPRESS_URL,''),now=loopbackOrigin(process.env.BULK209_NEXT_URL);
if(old===now)throw Error('Express and Next.js origin must be different.');
async function portUp(origin){const u=new URL(origin),port=Number(u.port||(u.protocol==='https:'?443:80));return new Promise(resolve=>{
 const socket=net.createConnection({host:u.hostname==='localhost'?'127.0.0.1':u.hostname.replace(/^\[|\]$/g,''),port});
 let finished=false;const finish=v=>{if(finished)return;finished=true;socket.destroy();resolve(v);};
 socket.setTimeout(1300);socket.once('connect',()=>finish(true));socket.once('error',()=>finish(false));socket.once('timeout',()=>finish(false));
});}
if(!await portUp(old)){console.log(`BULK209 READ-ONLY PARITY: MATCH=0 DIFF=0 SKIP=${probes.length} ERROR=0. Express unavailable (not a native API failure).`);process.exit(0);}
const norm=v=>Array.isArray(v)?v.map(norm):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,norm(v[k])])):v;
async function get(base,url){
 const r=await fetch(base+url,{method:'GET',redirect:'manual',headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
 if(Number(r.headers.get('content-length')||0)>1048576){await r.body?.cancel();return {status:r.status,body:'OVERSIZE'};}
 if(!/json/i.test(r.headers.get('content-type')||'')){await r.body?.cancel();return {status:r.status,body:'NON_JSON'};}
 const raw=await r.text();if(raw.length>1048576)return {status:r.status,body:'OVERSIZE'};
 try{return {status:r.status,body:JSON.stringify(norm(JSON.parse(raw)))}}catch{return {status:r.status,body:'INVALID_JSON'};}
}
let match=0,diff=0,skip=0,error=0;
for(const p of probes){assertSafeProbe(p);
 try{
  const [a,b]=await Promise.all([get(old,p.url),get(now,p.url)]);
  const isSeller=p.url.startsWith('/v2/api/sellers/');
  let result;
  if(a.status===503||b.status===503)result='SKIP';
  else if(isSeller)result=a.status===b.status&&a.status===401?'MATCH':'DIFF';
  else result=a.status===b.status&&a.body===b.body&&!['OVERSIZE','NON_JSON','INVALID_JSON'].includes(a.body)?'MATCH':'DIFF';
  if(result==='MATCH')match++;else if(result==='DIFF')diff++;else skip++;
  console.log(`${result} ${p.label}: Express=${a.status} Next=${b.status}`);
 }catch(e){error++;console.log(`ERROR ${p.label}: ${String(e?.cause?.code||e?.name||'connection failed')}`);}
}
console.log(`BULK209 READ-ONLY PARITY: MATCH=${match} DIFF=${diff} SKIP=${skip} ERROR=${error}. No HTTP writes.`);
if(diff||skip||error)process.exitCode=1;
