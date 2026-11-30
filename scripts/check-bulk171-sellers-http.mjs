/** BULK171 safe GET-only smoke check. Requires running Next.js server. */
const base=(process.env.BULK171_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const cookie=process.env.BULK171_ADMIN_COOKIE||'';
const cases=cookie?[
 ['/seller-categories',200],
 ['/seller-subcategories',400],
 ['/seller-subcategories-by-user',400],
 ['/trends?period=day',200],
 ['/chart?startDate=2026-11-01&endDate=2026-11-02',200],
 ['/seller-message/999999999999999',404]
]:[
 ['/seller-categories',401],
 ['/seller-subcategories',401],
 ['/seller-subcategories-by-user',401],
 ['/trends?period=day',401],
 ['/chart?startDate=2026-11-01&endDate=2026-11-02',401],
 ['/seller-message/999999999999999',401]
];
let pass=0,fail=0;
for(const [path,want] of cases){
 try{
  const response=await fetch(base+'/v2/api/sellers'+path,{method:'GET',headers:cookie?{Cookie:cookie}:{},redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(15000)});
  const ok=response.status===want;
  console.log(`${ok?'PASS':'FAIL'} ${response.status} GET /v2/api/sellers${path}${ok?'':`; expected ${want}`}`);
  if(ok)pass++;else fail++;
 }catch(e){fail++;console.log(`FAIL GET ${path}: ${e?.cause?.code||e?.name||'connection error'}`);}
}
console.log(`BULK171 SAFE HTTP: PASS=${pass} FAIL=${fail}`);
if(fail)process.exitCode=1;
