// Read-only anonymous auth-boundary HTTP check; GET only, no DB writes.
const base=(process.env.BULK166_NEXT_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
let pass=0,fail=0;
for(const suffix of ['/v2/api/category_conflict_logs/server-side','/v2/api/category_conflict_logs/server-side?page=1&limit=2&search=sample']){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const res=await fetch(base+suffix,{method:'GET',redirect:'manual',cache:'no-store',signal:controller.signal});
  if(res.status!==401) throw Error(`expected HTTP 401 for anonymous request, got ${res.status}`);
  console.log(`PASS 401 GET ${suffix}`);pass++;
 }catch(e){console.error(`FAIL GET ${suffix}: ${e.message}`);fail++;}finally{clearTimeout(timer);}
}
console.log(`BULK166 SAFE HTTP: PASS=${pass} FAIL=${fail}`);if(fail)process.exitCode=1;
