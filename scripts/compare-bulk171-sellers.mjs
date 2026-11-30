/** Original Express vs Next.js. GET-only; never modify DB. */
const next=(process.env.BULK171_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const legacy=(process.env.BULK171_EXPRESS_URL||'').replace(/\/+$/,'');
const cookie=process.env.BULK171_ADMIN_COOKIE||'';
const legacyCookie=process.env.BULK171_EXPRESS_COOKIE||'';
if(!legacy||!cookie){
 console.log('BULK171 PARITY: SKIP — set BULK171_EXPRESS_URL and authorized BULK171_ADMIN_COOKIE locally.');
 process.exit(0);
}
const cases=[
 '/seller-categories',
 '/seller-subcategories-by-user?user_id=1&category_id=1',
 '/seller-message/999999999999999',
 '/chart?startDate=2026-11-01&endDate=2026-11-02&type=ALLACTIVE'
];
const normalize=(x)=>Array.isArray(x)?x.map(normalize):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).filter(([k])=>!['password','real_password','remember_token','otp','email_token'].includes(k)).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,normalize(v)])):x;
let match=0,diff=0,error=0;
for(const path of cases){
 try{
  const [oldResponse,newResponse]=await Promise.all([
   fetch(legacy+'/v2/api/sellers'+path,{method:'GET',headers:legacyCookie?{Cookie:legacyCookie}:{},redirect:'manual',signal:AbortSignal.timeout(20000)}),
   fetch(next+'/v2/api/sellers'+path,{method:'GET',headers:{Cookie:cookie},redirect:'manual',signal:AbortSignal.timeout(20000)})
  ]);
  if(oldResponse.status!==newResponse.status){diff++;console.log(`DIFF ${path}: HTTP ${oldResponse.status} vs ${newResponse.status}`);continue;}
  let a,b;try{[a,b]=await Promise.all([oldResponse.json(),newResponse.json()]);}catch{error++;console.log(`ERROR ${path}: non-JSON response`);continue;}
  const left=JSON.stringify(normalize(a)),right=JSON.stringify(normalize(b));
  if(left===right){match++;console.log('MATCH '+path);}else{diff++;console.log('DIFF '+path+': response JSON differs (values withheld)');}
 }catch(e){error++;console.log(`ERROR ${path}: ${e?.cause?.code||e?.name||'request failed'}`);}
}
console.log(`BULK171 PARITY: MATCH=${match} DIFF=${diff} ERROR=${error} TOTAL=${cases.length}`);
if(diff||error)process.exitCode=1;
