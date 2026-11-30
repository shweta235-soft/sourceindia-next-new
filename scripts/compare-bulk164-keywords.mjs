// GET-only, and only guaranteed nonmutating inputs. A valid /:id, and /all,
// can change the ORIGINAL EXPRESS database and must never be probed here.
const next=(process.env.BULK164_NEXT_URL??'http://127.0.0.1:3000').replace(/\/$/,'');
const express=(process.env.BULK164_EXPRESS_URL??'').replace(/\/$/,'');
if(!express){console.error('Set BULK164_EXPRESS_URL to original Express backend origin');process.exit(2);}
const paths=['/v2/api/keywords/invalid','/v2/api/keywords/999999999999999'];
let match=0,diff=0,error=0;
function stable(value){
 if(Array.isArray(value))return value.map(stable);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,stable(v)]));
 return value;
}
for(const path of paths){try{
 const [a,b]=await Promise.all([fetch(next+path,{method:'GET',signal:AbortSignal.timeout(15000)}),fetch(express+path,{method:'GET',signal:AbortSignal.timeout(15000)})]);
 const [x,y]=await Promise.all([a.json(),b.json()]);
 if(a.status===b.status&&JSON.stringify(stable(x))===JSON.stringify(stable(y))){match++;console.log('MATCH',path);}else{diff++;console.log('DIFF',path,JSON.stringify({next:{status:a.status,data:x},express:{status:b.status,data:y}}).slice(0,1000));}
}catch(e){error++;console.log('ERROR',path,e.message);}}
console.log(`BULK164 PARITY: MATCH=${match} DIFF=${diff} ERROR=${error} TOTAL=${paths.length}`);
if(diff||error)process.exitCode=1;
