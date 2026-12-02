// Anonymous GETs only. No credentials, body, uploads, or writes.
const base=(process.env.BULK214_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const paths=[
 '/admin/enquiry-data?action=detail&number=TEST',
 '/admin/enquiry-data?action=open-detail&id=1',
 '/admin/enquiry-data?action=list&view=dashboard&page=1&limit=25',
 '/admin/enquiry-data?action=list&view=buyer&page=1&limit=10',
 '/admin/management-data?kind=roles&action=list&page=1&limit=25',
 '/admin/management-data?kind=roles&action=export',
 '/admin/management-data?kind=sub_admin&action=list&page=1&limit=25',
 '/admin/member-data?kind=buyers&action=detail&id=1',
 '/admin/member-data?kind=sellers&action=detail&id=1',
 '/admin/menu-data?kind=shortcut',
];
let pass=0,fail=0;
for(const path of paths){
 try{const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),12000);let res;
  try{res=await fetch(base+path,{method:'GET',redirect:'manual',headers:{'Accept':'application/json'},signal:ctl.signal});}finally{clearTimeout(t);}
  const ok=res.status===401;console.log(`${ok?'PASS':'FAIL'} ${path}: HTTP ${res.status}${ok?' (anonymous 401)':''}`);ok?pass++:fail++;
 }catch(e){console.log(`FAIL ${path}: ${e?.code||e?.message||e}`);fail++;}
}
console.log(`BULK214 ANON GET PASS=${pass} FAIL=${fail} TOTAL=${paths.length}; no writes/credentials; NOT authenticated parity.`);
if(fail)process.exitCode=1;
