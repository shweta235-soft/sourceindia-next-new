const next=(process.env.BULK167_NEXT_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const express=(process.env.BULK167_EXPRESS_URL||'').replace(/\/$/,'');
if(!express){console.log('SKIP: set BULK167_EXPRESS_URL to original Express API base (without /v2/api).');process.exit(0);}
const id=process.env.BULK167_PAGE_ID;
const paths=['/v2/api/pages/999999999999999'];if(id&&/^[1-9]\d*$/.test(id))paths.push('/v2/api/pages/'+id);
const normalize=v=>Array.isArray(v)?v.map(normalize):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,normalize(x)])):v;
let match=0,diff=0,error=0;
for(const p of paths){try{const [a,b]=await Promise.all([fetch(next+p,{signal:AbortSignal.timeout(12000),cache:'no-store'}),fetch(express+p,{signal:AbortSignal.timeout(12000),cache:'no-store'})]);const [j,k]=await Promise.all([a.json(),b.json()]);const equal=a.status===b.status&&JSON.stringify(normalize(j))===JSON.stringify(normalize(k));console.log(equal?'MATCH':'DIFF',p,`next=${a.status}`,`express=${b.status}`);if(!equal)console.log('Next:',JSON.stringify(j).slice(0,700),'Express:',JSON.stringify(k).slice(0,700));equal?match++:diff++;}catch(e){error++;console.log('ERROR',p,e.message);}}
console.log(`BULK167 READ-ONLY PARITY: MATCH=${match} DIFF=${diff} ERROR=${error}`);if(diff||error)process.exitCode=1;
