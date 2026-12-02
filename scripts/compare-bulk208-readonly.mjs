/** Optional loopback Express-vs-Next safe read-only comparison. NO writes, secrets or response logging. */
import {readFileSync} from 'node:fs';
import net from 'node:net';
import {loadBatch,safeProbes,assertSafeProbe,loopbackOrigin} from './bulk208-contract.mjs';
const batch=loadBatch(JSON.parse(readFileSync('migration/reports/bulk203-master-cutover-audit.json','utf8')));
const probes=safeProbes(batch);
if(!process.env.BULK208_EXPRESS_URL){console.log(`BULK208 PARITY SKIP=${probes.length}. Express origin not set. Native checks can run separately.`);process.exit(0);}
const express=loopbackOrigin(process.env.BULK208_EXPRESS_URL,''),next=loopbackOrigin(process.env.BULK208_NEXT_URL);
if(express===next)throw Error('Express and Next.js must use different local origins');
async function portUp(o){const u=new URL(o),port=Number(u.port||(u.protocol==='https:'?443:80));return new Promise(resolve=>{
 const s=net.createConnection({host:u.hostname==='localhost'?'127.0.0.1':u.hostname.replace(/^\[|\]$/g,''),port});
 let done=false;const end=v=>{if(done)return;done=true;s.destroy();resolve(v);};
 s.setTimeout(1200);s.once('connect',()=>end(true));s.once('error',()=>end(false));s.once('timeout',()=>end(false));
});}
if(!await portUp(express)){console.log(`BULK208 READ-ONLY PARITY: MATCH=0 DIFF=0 SKIP=${probes.length} ERROR=0. Express port closed; no native API failure inferred.`);process.exit(0);}
const normalize=value=>Array.isArray(value)?value.map(normalize):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,normalize(value[k])])):value;
async function request(base,url){
 const r=await fetch(base+url,{method:'GET',redirect:'manual',headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
 if(Number(r.headers.get('content-length')||0)>1048576){await r.body?.cancel();return {status:r.status,body:'OVERSIZE'};}
 if(!/json/i.test(r.headers.get('content-type')||'')){await r.body?.cancel();return {status:r.status,body:'NON_JSON'};}
 const raw=await r.text();if(raw.length>1048576)return {status:r.status,body:'OVERSIZE'};
 try{return {status:r.status,body:JSON.stringify(normalize(JSON.parse(raw)))}}catch{return {status:r.status,body:'BAD_JSON'};}
}
let match=0,diff=0,skip=0,error=0;
for(const p of probes){assertSafeProbe(p);
 try{
  const [oldR,newR]=await Promise.all([request(express,p.url),request(next,p.url)]);
  // Auth-boundary parity only compares status; authenticated payload parity is not tested.
  const protectedRoute=p.url.startsWith('/v2/api/sellers/');
  let verdict;
  if(oldR.status===503||newR.status===503)verdict='SKIP';
  else if(protectedRoute)verdict=(oldR.status===newR.status&&[401,403].includes(oldR.status))?'MATCH':'DIFF';
  else verdict=(oldR.status===newR.status&&oldR.body===newR.body&&!['OVERSIZE','NON_JSON','BAD_JSON'].includes(oldR.body))?'MATCH':'DIFF';
  if(verdict==='MATCH')match++;else if(verdict==='DIFF')diff++;else skip++;
  console.log(`${verdict} ${p.label}: Express=${oldR.status} Next=${newR.status}`);
 }catch(e){error++;console.log('ERROR '+p.label+': '+String(e?.cause?.code||e?.name||'request failed'));}
}
console.log(`BULK208 READ-ONLY PARITY: MATCH=${match} DIFF=${diff} SKIP=${skip} ERROR=${error}. Unauthenticated checks only; no writes.`);
if(diff||error||skip)process.exitCode=1;
