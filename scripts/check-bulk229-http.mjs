/** BULK229 live, safe, GET-only regression. Never mutates database or sends credentials. */
const origin=(process.env.BULK229_NEXT_ORIGIN||'http://127.0.0.1:3000').replace(/\/+$/,'');
const timeLimit=15000;const limit=12;let pass=0,fail=0,skip=0;
const totals=new Map();const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validId=x=>Number.isSafeInteger(Number(x))&&Number(x)>0;
async function req(path){const response=await fetch(origin+path,{method:'GET',headers:{Accept:'application/json'},signal:AbortSignal.timeout(timeLimit)});let body;try{body=await response.json()}catch{body=null}return {status:response.status,body,bridge:response.headers.get('x-sourceindia-legacy-bridge')}}
function listQuery(extra={},page=1){return '/v2/api/products/companies?'+new URLSearchParams({status:'1',is_delete:'0',limit:String(limit),page:String(page),...extra})}
function assertList(name,result){
 if(result.status!==200)throw Error(`HTTP ${result.status}: ${JSON.stringify(result.body)?.slice(0,160)}`);
 const d=result.body;if(!isObj(d)||!Array.isArray(d.companies)||!Number.isSafeInteger(d.total)||d.total<0)throw Error('Expected {companies:[],total:<nonnegative integer>}');
 if(d.companies.length>limit||d.companies.length>d.total)throw Error('Page length exceeds limit or total');
 const ids=d.companies.map(c=>Number(c?.id));if(ids.some(id=>!validId(id)))throw Error('Company ID missing or invalid');
 if(new Set(ids).size!==ids.length)throw Error('Duplicate company IDs in one page');
 const privateKeys=['email','password','real_password','phone','mobile','otp','token'];if(d.companies.some(c=>privateKeys.some(k=>Object.hasOwn(c,k))))throw Error('Unexpected private company field');
 return {total:d.total,ids};
}
async function check(name,extra){
 try{
  const first=assertList(name,await req(listQuery(extra)));
  if(first.total<=limit&&first.ids.length!==first.total)throw Error('First page/total mismatch');
  if(first.total>limit&&first.ids.length!==limit)throw Error('Full first page missing records');
  if(first.total>limit){
   const second=assertList(name+' page 2',await req(listQuery(extra,2)));
   if(second.total!==first.total)throw Error(`Unstable pagination total (page 1=${first.total}; page 2=${second.total})`);
   if(second.ids.some(id=>first.ids.includes(id)))throw Error('Duplicate IDs across consecutive pages');
   if(second.ids.length!==Math.min(limit,first.total-limit))throw Error('Second page count/total mismatch');
  }
  console.log(`PASS ${name}: 200, total=${first.total}, page1=${first.ids.length}${first.total>limit?', page2 verified':''}`);pass++;return first;
 }catch(e){console.error(`FAIL ${name}: ${e.message}`);fail++;return null}
}
async function getOptions(name,path){try{const r=await req(path);if(r.status!==200||!Array.isArray(r.body))throw Error(`HTTP ${r.status} or non-array options`);return r.body}catch(e){console.error(`FAIL ${name} options: ${e.message}`);fail++;return null}}
function pick(options,keys){if(!Array.isArray(options))return null;const selected=options.filter(x=>isObj(x)&&keys.some(k=>validId(x[k]))).sort((a,b)=>Number(b.company_count||0)-Number(a.company_count||0))[0];if(!selected)return null;return String(keys.map(k=>selected[k]).find(validId))}
const seller=await check('seller company-list',{is_seller:'1'});
const buyer=await check('buyer company-list',{is_seller:'0'});
const trading=await check('trading-list',{is_trading:'1'});
if(buyer)totals.set('buyer',buyer.total);if(trading)totals.set('trading',trading.total);
const categories=await getOptions('item categories','/v2/api/item_category/getitem?status=1');
const categoryId=pick(categories,['id','item_category_id']);
const subcategories=categoryId?await getOptions('item types','/v2/api/item_category/getitemtype/'+encodeURIComponent(categoryId)):null;
const subcategoryId=pick(subcategories,['id','item_subcategory_id']);
const interests=await getOptions('sourcing interests','/v2/api/interest_sub_categories/count_relation');
const interestId=pick(interests,['id','interest_sub_category_id','interest_subcategory_id','activity_id']);
for(const [name,id,params,group] of [
 ['buyer item_category',categoryId,id=>({is_seller:'0',item_category:id}),'buyer'],
 ['buyer item_subcategory',subcategoryId,id=>({is_seller:'0',item_subcategory:id}),'buyer'],
 ['trading interest_sub_categories',interestId,id=>({is_trading:'1',interest_sub_categories:id}),'trading'],
]){
 if(!id){console.log(`SKIP ${name}: native dropdown did not provide a valid ID`);skip++;continue}
 const result=await check(`${name}=${id}`,params(id));
 if(result&&totals.has(group)&&result.total>totals.get(group)){console.error(`FAIL ${name}: filtered total exceeds unfiltered ${group} total`);fail++}
 if(result&&result.total===0)console.log(`NOTE ${name}: 0 matches; API contract verified but matching-data semantics not established`);
}
for(const [name,extra] of [['nonpublic status',{status:'0'}],['malformed ID',{is_seller:'0',item_category:'not-an-id'}],['unknown filter',{unknown:'1'}]]){
 try{const r=await req(listQuery(extra));if(r.status!==400)throw Error(`Expected HTTP 400, got ${r.status}`);console.log(`PASS DENIED ${name}: 400`);pass++}catch(e){console.error(`FAIL DENIED ${name}: ${e.message}`);fail++}
}
try{const r=await req('/v2/api/__bulk225_unregistered_safe_probe__');if(r.status!==404||r.bridge!=='disabled')throw Error(`Expected disabled legacy catch-all 404; got HTTP ${r.status}`);console.log('PASS legacy bridge default-deny: 404');pass++}catch(e){console.error(`FAIL legacy bridge default-deny: ${e.message}`);fail++}
console.log(`BULK229 LIVE GET: PASS=${pass} FAIL=${fail} SKIP=${skip}; six company contracts, pagination, security and bridge-off checks; no writes`);
if(fail||skip){console.error('BULK229 not fully verified. Resolve FAIL/SKIP before treating it as final acceptance.');process.exitCode=1}