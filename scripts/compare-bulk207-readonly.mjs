/** Optional loopback Express-vs-Next GET-only comparison; no private payload logging. */
import {readFileSync} from 'node:fs';
import net from 'node:net';
import {loadBatch,selection,localOrigin,assertSafeProbe} from './bulk207-contract.mjs';
const audit=JSON.parse(readFileSync('migration/reports/bulk203-master-cutover-audit.json','utf8'));
const probes=selection(loadBatch(audit));
if(!process.env.BULK207_EXPRESS_URL){
 console.log(`BULK207 READ-ONLY PARITY: SKIP=${probes.length}. Express URL not configured. Next.js safe HTTP can be tested independently.`);
 process.exit(0);
}
const orig=localOrigin(process.env.BULK207_EXPRESS_URL,'');
const next=localOrigin(process.env.BULK207_NEXT_URL,'http://127.0.0.1:3000/');
if(orig===next)throw Error('Different local Express and Next.js ports are required.');
async function portReachable(origin){const u=new URL(origin),port=Number(u.port|| (u.protocol==='https:'?443:80));return await new Promise(resolve=>{
 const socket=net.createConnection({host:u.hostname==='localhost'?'127.0.0.1':u.hostname.replace(/^\[|\]$/g,''),port});
 let done=false;const finish=v=>{if(done)return;done=true;socket.destroy();resolve(v);};
 socket.setTimeout(1250);socket.once('connect',()=>finish(true));socket.once('error',()=>finish(false));socket.once('timeout',()=>finish(false));
 });}
if(!await portReachable(orig)){
 console.log(`BULK207 READ-ONLY PARITY: MATCH=0 DIFF=0 SKIP=${probes.length} ERROR=0. Original Express local port closed; no API failure inferred.`);
 process.exit(0);
}
const canon=o=>Array.isArray(o)?o.map(canon):o&&typeof o==='object'?Object.fromEntries(Object.keys(o).sort().map(k=>[k,canon(o[k])])):o;
async function query(base,p){
 const r=await fetch(base+p,{method:'GET',headers:{Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(12000)});
 const type=r.headers.get('content-type')||'';
 if(Number(r.headers.get('content-length')||0)>1048576){await r.body?.cancel();return {status:r.status,body:'OVERSIZE'};}
 if(!/json/i.test(type)){await r.body?.cancel();return {status:r.status,body:'NON_JSON'};}
 const raw=await r.text();if(raw.length>1048576)return {status:r.status,body:'OVERSIZE'};
 try{return {status:r.status,body:JSON.stringify(canon(JSON.parse(raw)))}}catch{return {status:r.status,body:'MALFORMED_JSON'};}
}
let match=0,diff=0,skip=0,error=0;
for(const p of probes){assertSafeProbe(p);try{
 const [a,b]=await Promise.all([query(orig,p.path),query(next,p.path)]);
 const unavailable=[401,403,503].includes(a.status)||[401,403,503].includes(b.status);
 const result=unavailable?'SKIP':a.status===b.status&&a.body===b.body&&!['OVERSIZE','NON_JSON','MALFORMED_JSON'].includes(a.body)?'MATCH':'DIFF';
 if(result==='MATCH')match++;else if(result==='DIFF')diff++;else skip++;
 console.log(`${result} ${p.label}: Express=${a.status}, Next=${b.status}${result==='DIFF'?' (status/body differs; body not printed)':''}`);
 }catch(e){error++;console.log(`ERROR ${p.label}: ${String(e?.cause?.code||e?.name||'request failed')}`);}}
console.log(`BULK207 READ-ONLY PARITY: MATCH=${match} DIFF=${diff} SKIP=${skip} ERROR=${error}. No writes sent.`);
if(error||diff||skip)process.exitCode=1;
