/** BULK173 GET-only parity: neither side receives POST/PUT/PATCH/DELETE. */
const newer=(process.env.BULK173_NEXT_URL??'http://127.0.0.1:3000').replace(/\/$/,'');
const legacy=process.env.BULK173_EXPRESS_URL?.replace(/\/$/,'');
if(!legacy){console.log('SKIP BULK173 parity: set BULK173_EXPRESS_URL to running original Express server.');process.exit(0);}
const cases=['/v2/api/roles','/v2/api/roles/server-side?page=1&limit=2','/v2/api/roles/999999999999999'];
if(process.env.BULK173_ROLE_ID&&/^[1-9]\d{0,14}$/.test(process.env.BULK173_ROLE_ID))cases.push('/v2/api/roles/'+process.env.BULK173_ROLE_ID);
function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)]));
 return value;
}
async function get(base,path){
 const r=await fetch(base+path,{method:'GET',headers:{accept:'application/json'},signal:AbortSignal.timeout(15000)});
 const raw=await r.text();let data;try{data=JSON.parse(raw)}catch{data=raw};return {status:r.status,data:canonical(data)};
}
let match=0,diff=0,error=0;
for(const path of cases){
 try{
  const [a,b]=await Promise.all([get(legacy,path),get(newer,path)]);
  if(a.status===b.status&&JSON.stringify(a.data)===JSON.stringify(b.data)){console.log(`MATCH ${path} ${a.status}`);match++;}
  else{console.log(`DIFF ${path} Express=${a.status} Next=${b.status}`);console.log('Express:',JSON.stringify(a.data).slice(0,600));console.log('Next:',JSON.stringify(b.data).slice(0,600));diff++;}
 }catch(e){console.log(`ERROR ${path}: ${e.message}`);error++;}
}
console.log(`BULK173 PARITY: MATCH=${match} DIFF=${diff} ERROR=${error} TOTAL=${cases.length}`);
if(diff||error)process.exitCode=1;
