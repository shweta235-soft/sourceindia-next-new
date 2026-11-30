// BULK169 read-only comparison. Only GET; never invoke legacy write routes.
const next=(process.env.BULK169_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const express=(process.env.BULK169_EXPRESS_URL||'').replace(/\/+$/,'');
const cookie=process.env.BULK169_ADMIN_COOKIE||'';
if(!express||!cookie){console.log('BULK169 READ-ONLY PARITY SKIP: set BULK169_EXPRESS_URL and BULK169_ADMIN_COOKIE locally.');process.exit(0);}
const paths=['/count','/999999999999999'];let match=0,diff=0,errors=0;
const canonical=(o)=>Array.isArray(o)?o.map(canonical):o&&typeof o==='object'?Object.fromEntries(Object.entries(o).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])):o;
for(const path of paths){
 try{
  const opts=(headers)=>({method:'GET',headers,cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(12000)});
  const [a,b]=await Promise.all([fetch(express+'/v2/api/buyers'+path,opts({})),fetch(next+'/v2/api/buyers'+path,opts({Cookie:cookie}))]);
  const [left,right]=await Promise.all([a.json(),b.json()]);
  const value=(x)=>path==='/count'?x:{message:x?.message};
  if(a.status===b.status&&JSON.stringify(canonical(value(left)))===JSON.stringify(canonical(value(right)))){match++;console.log('MATCH GET '+path);}
  else{diff++;console.log(`DIFF GET ${path} Express=${a.status} Next=${b.status}; response bodies withheld`);}
 }catch(e){errors++;console.log('ERROR GET '+path+': '+(e?.cause?.code||e?.message||'unknown'));}
}
console.log(`BULK169 READ-ONLY PARITY: MATCH=${match} DIFF=${diff} ERROR=${errors} TOTAL=${paths.length}`);
if(diff||errors)process.exitCode=1;
