/** BULK227 real native filter options probe. Read-only POST /sub_categories/categories is SELECT-only. */
const base=(process.env.BULK227_NEXT_ORIGIN||'http://127.0.0.1:3000').replace(/\/+$/,'');
let pass=0,fail=0,skip=0;
async function request(name,path,method='GET',body){
 try{
  const headers={Accept:'application/json'};
  if(method==='POST')headers['Content-Type']='application/json';
  const res=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  const contentType=res.headers.get('content-type')||'';
  const data=contentType.includes('application/json')?await res.json():null;
  if(res.status!==200||!Array.isArray(data)){console.error('FAIL '+name+': HTTP '+res.status+', expected JSON array');fail++;return null}
  if(data.some(x=>!x||typeof x!=='object'||!Number.isSafeInteger(Number(x.id))||Number(x.id)<1||typeof x.name!=='string')){
    console.error('FAIL '+name+': unexpected option id/name fields');fail++;return null;
  }
  if(name==='core activities'&&data.some(x=>Number(x.status)!==1||Number(x.is_delete)!==0)){
    console.error('FAIL '+name+': status=1/is_delete=0 NOT enforced');fail++;return null;
  }
  console.log('PASS '+name+': 200 native options='+data.length);pass++;return data;
 }catch(e){console.error('FAIL '+name+': '+(e instanceof Error?e.message:String(e)));fail++;return null}
}
const categories=await request('product categories','/v2/api/categories/product-categories?is_delete=0&status=1');
const cores=await request('core activities','/v2/api/core_activities?is_delete=0&status=1');
await request('states','/v2/api/location/states/101');
await request('sourcing-interest relations','/v2/api/interest_sub_categories/count_relation');
const items=await request('item categories','/v2/api/item_category/getitem?status=1');
const cid=categories?.find(x=>Number.isSafeInteger(Number(x.id))&&Number(x.id)>0)?.id;
const aid=cores?.find(x=>Number.isSafeInteger(Number(x.id))&&Number(x.id)>0)?.id;
const iid=items?.find(x=>Number.isSafeInteger(Number(x.id))&&Number(x.id)>0)?.id;
if(cid)await request('subcategories by selected category','/v2/api/sub_categories/categories','POST',{categories:[Number(cid)]});
else{console.log('SKIP subcategories POST: no valid native category id available');skip++}
if(aid)await request('activities by core','/v2/api/activities/coreactivity/'+encodeURIComponent(String(aid)));
else{console.log('SKIP activities by core: no valid core id available');skip++}
if(iid)await request('item types by category','/v2/api/item_category/getitemtype/'+encodeURIComponent(String(iid)));
else{console.log('SKIP item types: no valid item-category id available');skip++}
console.log('BULK227 LIVE FILTERS: PASS='+pass+' FAIL='+fail+' SKIP='+skip+' TOTAL=8; No database writes, authorized mutations, emails, or Express.');
if(fail||skip)process.exitCode=1;
