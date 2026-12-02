// Anonymous authentication boundary only; no bearer, cookies, mutation or Express requests.
const base=(process.env.BULK216_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const cases=[
 ['Enquiry detail','/admin/enquiry-data?action=detail&number=TEST'],
 ['Open enquiry detail','/admin/enquiry-data?action=open-detail&id=1'],
 ['Roles export','/admin/management-data?kind=roles&action=export'],
 ['Sub Admin list','/admin/management-data?kind=sub_admin&action=list&page=1&limit=25'],
];
let pass=0,fail=0;
for(const [name,path] of cases){
 try{
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),10000);
  let response;try{response=await fetch(base+path,{redirect:'manual',cache:'no-store',headers:{'Accept':'application/json'},signal:c.signal});}finally{clearTimeout(timer);}
  if(response.status===401){console.log(`PASS ${name}: anonymous HTTP 401`);pass++;}
  else {console.log(`FAIL ${name}: HTTP ${response.status}, expected 401`);fail++;}
 }catch(e){console.log(`FAIL ${name}: ${e?.cause?.code||e?.code||e?.message}`);fail++;}
}
console.log(`BULK216 ANON ADMIN HTTP PASS=${pass} FAIL=${fail} TOTAL=${cases.length}; no credentials/writes. NOT authenticated parity.`);
if(fail)process.exitCode=1;
