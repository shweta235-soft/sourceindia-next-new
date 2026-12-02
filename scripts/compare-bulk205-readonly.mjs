/** Optional localhost Express vs Next comparison; GET-only, never prints API payloads. */
import {probes,localBase} from './bulk205-contract.mjs';
const next=localBase(process.env.BULK205_NEXT_URL,'http://127.0.0.1:3000/');
if(!process.env.BULK205_EXPRESS_URL)throw Error('Set BULK205_EXPRESS_URL to a running local Express server origin.');
const express=localBase(process.env.BULK205_EXPRESS_URL,'');
if(express===next)throw Error('Express and Next origins must be different for comparison.');
let match=0,diff=0,error=0;
function stable(v){if(Array.isArray(v))return v.map(stable);if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])]));return v;}
async function read(base,path){const res=await fetch(base+path,{method:'GET',redirect:'manual',headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)});const type=res.headers.get('content-type')||'';if(!type.includes('json')){await res.body?.cancel();return {status:res.status,body:'NON_JSON'}};const data=await res.json();return {status:res.status,body:JSON.stringify(stable(data))};}
for(const [label,path] of probes){
 try{const [a,b]=await Promise.all([read(express,path),read(next,path)]);const same=a.status===b.status&&a.body===b.body;
 console.log(`${same?'MATCH':'DIFF'} ${label}: Express=${a.status}, Next=${b.status}${same?'':' (body/status difference; payload redacted)'}`);if(same)match++;else diff++;
 }catch(e){error++;console.log(`ERROR ${label}: ${String(e?.cause?.code||e?.name||'fetch failed')}`);}
}
console.log(`BULK205 READ PARITY: MATCH=${match} DIFF=${diff} ERROR=${error}. Anonymous GET probes only; not a full parity proof.`);
if(diff||error)process.exitCode=1;
