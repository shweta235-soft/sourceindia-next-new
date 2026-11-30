/** No authenticated requests, DB writes, credentials, or legacy reads. */
const base=process.env.BULK150_URL||'http://localhost:3000';
const cases=[
 ['GET','/v2/api/sub_admin',401],
 ['GET','/v2/api/sub_admin/count',401],
 ['GET','/v2/api/sub_admin/server-side?page=1&limit=2',401],
 ['GET','/v2/api/sub_admin/1',401],
 ['POST','/v2/api/sub_admin',403],
 ['PUT','/v2/api/sub_admin/1',403],
 ['DELETE','/v2/api/sub_admin/1',403],
 ['DELETE','/v2/api/sub_admin/delete-selected',403],
 ['PATCH','/v2/api/sub_admin/1/status',403],
];
let pass=0,fail=0;
for(const [method,path,expected] of cases){
 try{
  const init={method,redirect:'manual',signal:AbortSignal.timeout(12000)};
  if(!['GET','HEAD'].includes(method)){init.headers={'content-type':'application/json'};init.body='{}';}
  const r=await fetch(base+path,init);
  if(r.status===expected){pass++;console.log('PASS anonymous denied',method,path,r.status);}
  else{fail++;console.log('FAIL anonymous boundary',method,path,'expected',expected,'actual',r.status);}
 }catch(e){fail++;console.log('ERROR',method,path,e.cause?.code||e.code||e.name);}
}
console.log(`BULK150 AUTH BOUNDARY PASS=${pass} FAIL=${fail} TOTAL=${cases.length}`);
console.log('No admin PII, authorized writes or outbound operations were requested.');
if(fail)process.exitCode=1;
