// BULK238 anonymous local-only GET checks; no tokens, cookies, writes or response bodies printed.
// Run AFTER npm run dev; localhost:3000 default. Optional BULK238_NEXT_URL=http://127.0.0.1:3000
const definitions=[
 {path:'sellers/count',expect:401},
 {path:'sellers/server-side?page=1&limit=2',expect:401},
 {path:'buyers/count',expect:401},
 {path:'buyers/server-side?page=1&limit=2',expect:401},
 {path:'signup/server-side?page=1&limit=2',expect:401},
 {path:'enquiries/count',expect:200,shape:'enquiryCount'},
 {path:'enquiries/server-side?page=1&limit=2',expect:200,shape:'grid'},
 {path:'enquiries/filtered',expect:200,shape:'array'},
 {path:'enquiries/chart',expect:200,shape:'array'},
 {path:'open_enquiries/count',expect:200,shape:'openCount'},
 {path:'open_enquiries/server-side?page=1&limit=2',expect:200,shape:'grid'},
 {path:'products/count',expect:200,shape:'productCount'},
];
const base=process.env.BULK238_NEXT_URL??'http://127.0.0.1:3000';
let url;
try{url=new URL(base);}catch{console.error('Invalid BULK238_NEXT_URL');process.exit(2);}
if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash){
 console.error('SAFE STOP: BULK238_NEXT_URL must be a plain loopback origin.');process.exit(2);
}
const integer=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const shape=(kind,x)=>{
 if(kind==='array')return Array.isArray(x);
 if(kind==='grid')return record(x)&&Array.isArray(x.data)&&integer(x.totalRecords)&&integer(x.filteredRecords);
 if(kind==='openCount')return record(x)&&integer(x.total)&&integer(x.deleted);
 if(kind==='productCount')return record(x)&&['total','statusPublic','statusDraft','addedThisMonth'].every(k=>integer(x[k]));
 if(kind==='enquiryCount')return record(x)&&['total','all','status1','status2','status0','getPublic','getApprove','getNotApprove'].every(k=>integer(x[k]));
 return true;
};
const cases=definitions.map((d,i)=>({...d,i}));
let failed=0;
async function check(d){
 const resource=d.path.split('?')[0];
 try{
  const full=new URL('/v2/api/'+d.path,url);
  const response=await fetch(full,{method:'GET',headers:{Accept:'application/json'},redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(15000),cache:'no-store'});
  const contentType=response.headers.get('content-type')??'';
  const validStatus=response.status===d.expect;
  let validShape=true;
  if(validStatus&&d.expect===200){
   validShape=contentType.includes('application/json');
   if(validShape){try{validShape=shape(d.shape,await response.json());}catch{validShape=false;}}
  }
  if(validStatus&&validShape)console.log(`PASS ${resource}: anonymous HTTP ${response.status}${d.shape?' + '+d.shape+' shape':''}`);
  else{failed++;console.error(`FAIL ${resource}: HTTP ${response.status}, expected ${d.expect}${validShape?'':' (invalid JSON shape)'}`);}
 }catch(err){failed++;console.error(`FAIL ${resource}: request failed (${err?.name??'unknown'})`);}
}
// 3 concurrent requests at most: low-impact and safe for local DB.
for(let i=0;i<cases.length;i+=3)await Promise.all(cases.slice(i,i+3).map(check));
console.log(`BULK238 ANONYMOUS GET: PASS=${definitions.length-failed} FAIL=${failed} TOTAL=${definitions.length}; no writes, cookies or credentials`);
if(failed)process.exitCode=1;