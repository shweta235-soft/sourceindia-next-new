/** Opt-in anonymous status comparison only; cannot compare authenticated payloads.
 * Server processes must already run against independently authorized QA data.
 * Nothing is saved or sent to third-party networks.
 */
if(!process.argv.includes('--http-safe')){
 console.log('BULK203 parity: default offline. Use --http-safe --legacy=http://127.0.0.1:5000 --next=http://127.0.0.1:3000');process.exit(0);
}
const arg=(key)=>process.argv.find(x=>x.startsWith(key+'='))?.slice(key.length+1);
const legacy=arg('--legacy'),next=arg('--next');
for(const value of [legacy,next])if(!value||!/^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}\/?$/.test(value))throw Error('Only loopback HTTP endpoints accepted');
const routes=['count','server-side?page=1&limit=2','filtered','get-buyer-sourcing-interests?user_id=1','chart?startDate=2026-11-01&endDate=2026-11-02'];
let match=0;
for(const x of routes){
 const req=async base=>{const r=await fetch(`${base.replace(/\/$/,'')}/v2/api/buyers/${x}`,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'cache-control':'no-store'}});return r.status;};
 try{const [a,b]=await Promise.all([req(legacy),req(next)]);if(a===b){match++;console.log(`MATCH ${x}: statuses ${a}`);}else console.log(`DIFF ${x}: legacy=${a} next=${b}`);}
 catch(e){console.error(`ERROR ${x}: ${e?.message??e}`);process.exitCode=1;}
}
console.log(`BULK203 anon status: ${match}/5 matched. Not authenticated behavioral parity.`);
