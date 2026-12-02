// Optional read-only HTTP status comparison for buyers; two GETs only, no secrets.
import assert from 'node:assert/strict';
const legacy=process.env.BULK201_LEGACY_URL||'';
const native=process.env.BULK201_NEXT_URL||'http://127.0.0.1:3000';
if(!legacy){console.log('BULK201 READ-ONLY PARITY SKIP: set BULK201_LEGACY_URL to an isolated local Express server (no production DB).');process.exit(0);}
for(const uri of [legacy,native]){const u=new URL(uri);assert.ok(['localhost','127.0.0.1','::1'].includes(u.hostname),'Only localhost is allowed');}
const paths=['/v2/api/buyers/','/v2/api/buyers/999999999999999'];
let matched=0,diffs=0;
for(const p of paths){
 try{const opts={method:'GET',redirect:'manual',signal:AbortSignal.timeout(10000)};
  const [a,b]=await Promise.all([fetch(legacy.replace(/\/+$/,'')+p,opts),fetch(native.replace(/\/+$/,'')+p,opts)]);
  if(a.status===b.status){matched++;console.log('STATUS MATCH '+p+': '+a.status);}else{diffs++;console.log('STATUS DIFFER '+p+': Express '+a.status+', Next '+b.status+' (auth boundaries may intentionally differ)');}
 }catch(e){diffs++;console.log('ERROR '+p+': '+(e.cause?.code||e.message));}
}
console.log(`BULK201 READ-ONLY STATUS PARITY: MATCH=${matched} DIFFER=${diffs}; response bodies not accessed; not a full parity test.`);
if(diffs)process.exitCode=1;
