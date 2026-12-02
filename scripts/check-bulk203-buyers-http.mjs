/** Anonymous safety smoke: sends only five GETs to local Next.js, no cookies. */
const base=(process.argv.find(v=>v.startsWith('--base='))||'--base=http://127.0.0.1:3000').slice(7);
if(!/^http:\/\/(?:localhost|127\.0\.0\.1):\d{2,5}\/?$/.test(base))throw Error('Only local loopback HTTP allowed');
const urls=['count','server-side?page=1&limit=2','filtered','get-buyer-sourcing-interests?user_id=1','chart?startDate=2026-11-01&endDate=2026-11-02'];
let pass=0;
for(const endpoint of urls){
 try{const r=await fetch(`${base.replace(/\/$/,'')}/v2/api/buyers/${endpoint}`,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'cache-control':'no-store'}});
  if(r.status===401){pass++;console.log(`PASS GET buyers/${endpoint}: 401`);}else{console.error(`FAIL GET buyers/${endpoint}: expected 401, got ${r.status}`);}}
 catch(e){console.error(`FAIL GET buyers/${endpoint}: ${String(e?.message??e)}`);}
}
console.log(`BULK203 SAFE HTTP: ${pass}/5 PASS; no credentials, response bodies, uploads, emails or writes.`);
if(pass!==5)process.exitCode=1;
