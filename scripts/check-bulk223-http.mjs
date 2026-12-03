/** Safe probes: no auth, authorized writes, uploads or ticket data. */
const base=(process.env.BULK223_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const probes=[
['POST admin login without Origin', '/api/admin-session', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'invalid',password:'invalid'})},[403]],
['DELETE admin logout without Origin', '/api/admin-session', {method:'DELETE'},[403]],
['GET admin session unsupported', '/api/admin-session', {},[405]],
['GET public settings (read-only)', '/api/site-settings', {},[200,502,503]],
['GET public ticket tracking unsupported', '/api/support/track', {},[405]],
['POST tracking unsupported content-type', '/api/support/track', {method:'POST',headers:{'Content-Type':'text/plain'},body:'bad'},[415]],
['POST tracking invalid body', '/api/support/track', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'invalid',number:'bad*'})},[400]],
['POST tracking unknown format (no DB)', '/api/support/track', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'test@example.invalid',number:'INVALID'})},[404]],
];
let pass=0;
for(const [name,path,init,expected] of probes){
 try{
  const response=await fetch(base+path,{...init,redirect:'manual',signal:AbortSignal.timeout(10000)});
  const ok=expected.includes(response.status);
  console.log((ok?'PASS ':'FAIL ')+name+': '+response.status+(name.includes('settings')&&response.status!==200?' (DB/runtime not verified)':''));
  if(ok)pass++;
 }catch(error){console.error('FAIL '+name+': '+String(error));}
}
console.log(`BULK223 SAFE HTTP: PASS=${pass} FAIL=${probes.length-pass} TOTAL=${probes.length}; no credentials or authorized writes.`);
if(pass!==probes.length)process.exitCode=1;
