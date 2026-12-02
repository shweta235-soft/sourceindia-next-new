/** GET-only local Express vs Next comparison; no write or private payload logging. */
import {readProbes,localOrigin,isGetProbe} from './bulk206-contract.mjs';
const next=localOrigin(process.env.BULK206_NEXT_URL,'http://127.0.0.1:3000/');
if(!process.env.BULK206_EXPRESS_URL)throw Error('Set BULK206_EXPRESS_URL to your loopback Express origin.');
const express=localOrigin(process.env.BULK206_EXPRESS_URL,'');
if(next===express)throw Error('Next and Express must be separate local origins.');
const normalize=v=>Array.isArray(v)?v.map(normalize):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalize(v[k])])):v;
async function query(base,path){
 const r=await fetch(base+path,{method:'GET',redirect:'manual',headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
 const type=r.headers.get('content-type')||'';
 if(Number(r.headers.get('content-length')||0)>1024*1024){await r.body?.cancel();return {status:r.status,body:'OVERSIZE_RESPONSE'};}
 if(!/json/i.test(type)){await r.body?.cancel();return {status:r.status,body:'NON_JSON'};}
 const raw=await r.text();if(raw.length>1024*1024)return {status:r.status,body:'OVERSIZE_RESPONSE'};
 let val;try{val=JSON.parse(raw);}catch{return {status:r.status,body:'MALFORMED_JSON'};}
 return {status:r.status,body:JSON.stringify(normalize(val))};
}
let matched=0,diff=0,skip=0,failed=0;
for(const {label,path} of readProbes){
 if(!isGetProbe(path))throw Error('Refusing unsafe request: '+path);
 try{const [a,b]=await Promise.all([query(express,path),query(next,path)]);
  const unavailable=[401,403,503].includes(a.status)||[401,403,503].includes(b.status);
  const comparison=unavailable?'SKIP':a.status===b.status&&a.body===b.body&&a.body!=='OVERSIZE_RESPONSE'?'MATCH':'DIFF';
  if(comparison==='MATCH')matched++;else if(comparison==='SKIP')skip++;else diff++;
  console.log(`${comparison} ${label}: Express=${a.status}, Next=${b.status}${comparison==='DIFF'?' (status/body mismatch or unsupported response; data not logged)':''}`);
 }catch(e){failed++;console.log(`ERROR ${label}: ${String(e?.cause?.code||e?.name||'request failed')}`);}
}
console.log(`BULK206 READ-ONLY PARITY: MATCH=${matched} DIFF=${diff} SKIP=${skip} ERROR=${failed}. No writes, no credentials.`);
if(diff||failed||skip)process.exitCode=1;
