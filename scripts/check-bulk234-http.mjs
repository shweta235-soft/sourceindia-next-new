/** BULK234: Safe native Admin GET verification. No headless browser or writes.
 * For signed tests: set BULK234_ADMIN_COOKIE via hidden local PowerShell input, never paste in chat.
 */
import process from 'node:process';
const origin=process.env.BULK234_NEXT_URL||'http://127.0.0.1:3000';
const target=new URL(origin);
if(!['localhost','127.0.0.1','[::1]'].includes(target.hostname)||target.protocol!=='http:'||target.pathname!=='/'||target.username||target.password||target.search||target.hash){throw Error('BULK234 SAFE STOP: localhost Next.js origin only');}
const cookie=process.env.BULK234_ADMIN_COOKIE?.trim()||'';
if(cookie && !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(cookie))throw Error('BULK234: invalid signed cookie format; do not paste cookie into chat');
const dashboard=[
 ['seller-count','sellers/count','object'],['buyer-count','buyers/count','object'],
 ['categories-count','categories/count','object'],['subcategories-count','sub_categories/count','object'],
 ['item-categories-count','item_category/count','object'],['item-subcategories-count','item_sub_category/count','object'],
 ['items-count','items/count','object'],['products-count','products/count','object'],
 ['enquiries-count','enquiries/count','object'],
 ['seller-chart','sellers/chart','array'],['buyer-chart','buyers/chart','array'],
 ['enquiries-chart','enquiries/chart','array'],
 ['seller-chart-overall','sellers/chart&type=ALLACTIVE','array'],
];
const tests=[];
// Build each route explicitly; no user-controlled remote destination.
for(let i=0;i<dashboard.length;i++){
 const [label,path,shape]=dashboard[i];
 const [resource,type]=path.split('&type=');
 const q=new URLSearchParams({resource});if(type)q.set('type',type);
 tests[i]={label,shape,route:'/admin/dashboard-native-data?'+q};
}
tests.push({label:'seller-grid-initial',shape:'grid',route:'/admin/member-data?kind=sellers&variant=all&page=1&limit=25&sortBy=approve_date&sort=DESC'});
tests.push({label:'inactive-seller-grid-initial',shape:'grid',route:'/admin/member-data?kind=sellers&variant=inactive&page=1&limit=25&sortBy=id&sort=DESC'});
let pass=0,fail=0;
for(const t of tests){
 try{
  const headers={'Accept':'application/json'};if(cookie)headers.Cookie='si_admin_session='+cookie;
  const resp=await fetch(origin+t.route,{method:'GET',headers,redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(!cookie){if(resp.status!==401)throw Error('expected anonymous 401, got '+resp.status)}
  else{
   if(resp.status!==200)throw Error('HTTP '+resp.status);
   const value=await resp.json();
   const valid=t.shape==='array'?Array.isArray(value):t.shape==='grid'?Array.isArray(value?.data)&&Number.isInteger(value?.totalRecords)&&Number.isInteger(value?.filteredRecords):value!==null&&!Array.isArray(value)&&typeof value==='object';
   if(!valid)throw Error('unexpected '+t.shape+' JSON shape');
  }
  console.log('PASS '+t.label+': '+(cookie?'signed 200 + shape':'anonymous 401'));
  pass++;
 }catch(e){console.log('FAIL '+t.label+': '+(e instanceof Error?e.message:'Unknown error'));fail++;}
}
console.log(`BULK234 ${cookie?'SIGNED ADMIN':'ANONYMOUS'} GET: PASS=${pass} FAIL=${fail} TOTAL=${tests.length}; no writes/browser/headless`);
if(fail)process.exitCode=1;