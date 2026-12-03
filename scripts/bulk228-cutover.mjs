/** BULK228: Buyer item category/item type and trading interest native-only company filters.
 * No Express, DB writes, worktrees, npm ci, or React source mutations.
 */
import {existsSync,readFileSync,writeFileSync,mkdirSync,unlinkSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=process.cwd(),abs=x=>join(root,x),read=x=>readFileSync(abs(x),'utf8');
const contract='src/lib/localBulk116ProductsContracts.mjs';
const ui='src/components/public/CompanyListingFilter.tsx';
const productHandler='src/lib/localBulk116Products.ts';
const routes=['src/app/v2/api/products/companies/route.ts','src/app/v2/api/item_category/getitem/route.ts','src/app/v2/api/interest_sub_categories/count_relation/route.ts'];
const tests='scripts/bulk228-contract.test.mjs',http='scripts/check-bulk228-http.mjs',compare='scripts/compare-bulk228-readonly.mjs',report='migration/reports/bulk228-buyer-trading-filters.md';
const must=(ok,msg)=>{if(!ok)throw Error('BULK228 SAFE STOP: '+msg)};
for(const file of [contract,ui,productHandler,...routes])must(existsSync(abs(file)),'Missing required source: '+file);
const original=read(contract),visual=read(ui),handler=read(productHandler);
must(original.includes("if(q.has('status')&&q.get('status')!=='1')return null;"),'BULK226 public status=1 guard is missing');
must(original.includes("'ci.is_delete = 0'")&&original.includes('ux.status=1')&&original.includes('ux.is_approve=1'),'Company public-visibility guard has changed; unsafe to patch');
must(/const COMPANY_KEYS[^\n]*['\"]item_category['\"][^\n]*['\"]item_subcategory['\"][^\n]*['\"]interest_sub_categories['\"]/.test(original),'Expected buyer/trading company query keys missing');
must(original.includes('export function bulk116CompanyList(')&&original.includes('export function bulk116CompanyProducts('),'Could not delimit company parser');
must(handler.includes('bulk116CompanyList(req.url)')&&handler.includes('WHERE ${spec.where}')&&handler.includes('spec.values'),'Native DB count/list must use shared parameterized query spec');
must(read(routes[0]).includes('bulk116Companies')&&!read(routes[0]).includes('legacyExpressBridgeRequest'),'Company route is not native');
must(read(routes[1]).includes('getItemCategories')&&read(routes[2]).includes('interestSubcategoriesCountRelation'),'Dependent native filter routes changed');
must(visual.includes('mode==="seller"')&&visual.includes('mode==="buyer"')&&visual.includes('interest_sub_categories')&&visual.includes('item_subcategory'),'Listing filter modes changed');
const before=new Map(),staged=new Map();
function stage(path,source){const old=existsSync(abs(path))?readFileSync(abs(path)):null;if(old!==null&&old.toString('utf8')===source)return;if(!before.has(path))before.set(path,old);staged.set(path,source);}
const eol=original.includes('\r\n')?'\r\n':'\n';
const flag='BULK228_RELATIONAL_COMPANY_FILTERS';
const newBlock=[
"  // BULK228_RELATIONAL_COMPANY_FILTERS: only active, approved buyers/traders can match; no private rows returned.",
"  // Category and subcategory must match the same buyer sourcing-interest record.",
"  const buyerCategory=q.get('item_category'),buyerType=q.get('item_subcategory');",
"  if(buyerCategory!==null||buyerType!==null){",
"   const categoryIds=buyerCategory===null?null:csv(buyerCategory);",
"   const typeIds=buyerType===null?null:csv(buyerType);",
"   if((buyerCategory!==null&&!categoryIds)||(buyerType!==null&&!typeIds))return null;",
"   const filters=[],args=[];",
"   if(categoryIds){filters.push(`bsi.item_category_id IN (${categoryIds.map(()=>'?').join(',')})`);args.push(...categoryIds);}",
"   if(typeIds){filters.push(`bsi.item_subcategory_id IN (${typeIds.map(()=>'?').join(',')})`);args.push(...typeIds);}",
"   where.push(`EXISTS (SELECT 1 FROM users buyer INNER JOIN buyer_sourcing_interests bsi ON bsi.user_id=buyer.user_id WHERE buyer.company_id=ci.company_id AND buyer.status=1 AND buyer.is_delete=0 AND buyer.is_approve=1 AND buyer.is_seller=0 AND ${filters.join(' AND ')})`);",
"   values.push(...args);",
"  }",
"  if(q.has('interest_sub_categories')){",
"   const interestIds=csv(q.get('interest_sub_categories'));if(!interestIds)return null;",
"   where.push(`EXISTS (SELECT 1 FROM users trader INNER JOIN buyerinterests bi ON bi.buyer_id=trader.user_id WHERE trader.company_id=ci.company_id AND trader.status=1 AND trader.is_delete=0 AND trader.is_approve=1 AND trader.is_trading=1 AND bi.activity_id IN (${interestIds.map(()=>'?').join(',')}))`);",
"   values.push(...interestIds);",
"  }",
].join(eol);
let changedParser=original;
if(!original.includes(flag)){
 const start=original.indexOf('export function bulk116CompanyList('),end=original.indexOf('export function bulk116CompanyProducts(',start);
 must(start>=0&&end>start,'Cannot bound company parser safely');
 let slice=original.slice(start,end);
 // The original installer assumed one exact comment + denial line, including indentation.
 // Match the known unsupported-key statement semantically within this function only.
 const deny=/^[ \t]*if\s*\(\s*\[\s*['"]item_category['"]\s*,\s*['"]item_subcategory['"]\s*,\s*['"]interest_sub_categories['"]\s*\]\s*\.some\(\s*k\s*=>\s*q\.has\(\s*k\s*\)\s*\)\s*\)\s*return\s+null\s*;[ \t]*$/gm;
 const found=[...slice.matchAll(deny)];
 must(found.length<=1,'Multiple buyer/trading denial branches; refusing unsafe patch');
 if(found.length===1){
  slice=slice.replace(deny,'');
  slice=slice.replace(/^[ \t]*\/\/\s*The legacy buyer-interest filters are intentionally unsupported until relationship parity\.[ \t]*\r?\n?/m,'');
  console.log('BULK228 v2: recognized and removed one old unsupported-filter denial');
 }else{
  console.log('BULK228 v2: old denial is absent; checking for conflicting local filtering before insertion');
 }
 // Never silently leave an alternate denial or overwrite pre-existing filter logic.
 const knownKeys=/(?:['"]item_category['"]|['"]item_subcategory['"]|['"]interest_sub_categories['"])/;
 must(!knownKeys.test(slice),'Buyer/trading filter references already exist in parser with unknown semantics; inspect local source');
 const result=/^[ \t]*return\s*\{\s*\.\.\.paging\s*,\s*where\s*:\s*where\.join\(\s*['"] AND ['"]\s*\)\s*,\s*values\s*,\s*order\s*:\s*COMPANY_SORT\[sort\]\s*\}\s*;[ \t]*$/gm;
 const foundReturns=[...slice.matchAll(result)];
 must(foundReturns.length===1,'Expected one company list result return; got '+foundReturns.length+' (not patching)');
 const returnLine=foundReturns[0][0];
 slice=slice.replace(returnLine,newBlock+eol+returnLine);
 changedParser=original.slice(0,start)+slice+original.slice(end);
}else{
 // Previously installed: return with no additional edits and keep mandatory guards.
 must(original.includes('bsi.item_category_id')&&original.includes('bi.activity_id'),'BULK228 marker incomplete; refusing unsafe overwrite');
 console.log('BULK228 v2: native relational parser already installed');
}
stage(contract,changedParser);
let changedUi=visual;
const newMode='mode==="buyer" ? ["item_category","item_subcategory"].includes(key) : key==="interest_sub_categories"';
if(!visual.includes(newMode)){
 const oldUi=/mode\s*===\s*["']buyer["']\s*&&\s*\[\s*["']item_category["']\s*,\s*["']item_subcategory["']\s*\]\.includes\(\s*key\s*\)/g;
 const matches=[...visual.matchAll(oldUi)];
 must(matches.length===1,'Could not locate exactly one Buyer-only sidebar condition ('+matches.length+'); source unchanged');
 changedUi=visual.replace(oldUi,newMode);
}else console.log('BULK228 v2: Trading sidebar already updated');
stage(ui,changedUi);
// Check relational fields in already-native list/taxonomy handlers. No schema mutation.
const itemSource='src/lib/localBulk157ItemCategory.ts',interestSource='src/lib/localBulk144InterestSubcategories.ts';
for(const file of [itemSource,interestSource])must(existsSync(abs(file)),'Missing relation evidence: '+file);
const item=read(itemSource),interest=read(interestSource);
must(item.includes('buyer_sourcing_interests')&&item.includes('item_category_id')&&item.includes('item_subcategory_id')&&item.includes('user_id'),'buyer_sourcing_interests relationship not verified');
must(interest.includes('FROM buyerinterests')&&interest.includes('buyerinterests.buyer_id')&&interest.includes('buyerinterests.activity_id'),'buyerinterests user/interest relationships not verified');
const testContent=String.raw`import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bulk116CompanyList} from '../src/lib/localBulk116ProductsContracts.mjs';
const read=x=>readFileSync(x,'utf8');
const url=(params)=>'http://127.0.0.1:3000/v2/api/products/companies?'+new URLSearchParams({is_delete:'0',status:'1',limit:'12',page:'1',...params});
test('buyer item category connects to public user-linked sourcing interest',()=>{const x=bulk116CompanyList(url({is_seller:'0',item_category:'12'}));assert.ok(x);assert.match(x.where,/INNER JOIN buyer_sourcing_interests bsi ON bsi\.user_id=buyer\.user_id/);assert.match(x.where,/buyer\.company_id=ci\.company_id/);assert.match(x.where,/bsi\.item_category_id IN \(\?\)/);assert.deepEqual(x.values,[0,12])});
test('buyer item type connects to same approved buyer',()=>{const x=bulk116CompanyList(url({is_seller:'0',item_subcategory:'24'}));assert.ok(x);assert.match(x.where,/bsi\.item_subcategory_id IN \(\?\)/);assert.match(x.where,/buyer\.status=1 AND buyer\.is_delete=0 AND buyer\.is_approve=1 AND buyer\.is_seller=0/);assert.deepEqual(x.values,[0,24])});
test('combined buyer item filters require one sourcing-interest row',()=>{const x=bulk116CompanyList(url({is_seller:'0',item_category:'7,8',item_subcategory:'31'}));assert.ok(x);assert.match(x.where,/bsi\.item_category_id IN \(\?,\?\).*AND bsi\.item_subcategory_id IN \(\?\)/);assert.equal((x.where.match(/INNER JOIN buyer_sourcing_interests/g)||[]).length,1);assert.deepEqual(x.values,[0,7,8,31])});
test('trading interest category joins buyerinterests activity id to same active trader',()=>{const x=bulk116CompanyList(url({is_trading:'1',interest_sub_categories:'16'}));assert.ok(x);assert.match(x.where,/INNER JOIN buyerinterests bi ON bi\.buyer_id=trader\.user_id/);assert.match(x.where,/bi\.activity_id IN \(\?\)/);assert.match(x.where,/trader\.is_trading=1/);assert.match(x.where,/trader\.status=1 AND trader\.is_delete=0 AND trader\.is_approve=1/);assert.deepEqual(x.values,[1,16])});
test('multiple trading interests are bound and deduplicated',()=>{const x=bulk116CompanyList(url({is_trading:'1',interest_sub_categories:'5,6,5'}));assert.ok(x);assert.match(x.where,/bi\.activity_id IN \(\?,\?\)/);assert.deepEqual(x.values,[1,5,6])});
test('invalid/malformed relation filters fail closed',()=>{for(const key of ['item_category','item_subcategory','interest_sub_categories'])for(const bad of ['0','-1','undefined','1 OR 1=1','1,,2','1.2','a','1,'.repeat(22)])assert.equal(bulk116CompanyList(url({[key]:bad})),null, key+'='+bad)});
test('private status, duplicates and unknown keys still rejected',()=>{for(const params of [{status:'0'},{status:'2'},{is_delete:'1'},{is_approve:'0'},{secret:'1'}])assert.equal(bulk116CompanyList(url(params)),null,JSON.stringify(params));assert.equal(bulk116CompanyList(url({item_category:'1'})+'&item_category=2'),null)});
test('baseline public seller/buyer/trading lists remain accepted',()=>{for(const params of [{is_seller:'1'},{is_seller:'0'},{is_trading:'1'}]){const x=bulk116CompanyList(url(params));assert.ok(x);assert.match(x.where,/ci\.is_delete = 0/);assert.match(x.where,/ux\.status=1 AND ux\.is_delete=0 AND ux\.is_approve=1/)} });
test('buyer/trading mode UI displays only intended filter keys',()=>{const source=read('src/components/public/CompanyListingFilter.tsx');assert.ok(source.includes('mode==="buyer" ? ["item_category","item_subcategory"].includes(key) : key==="interest_sub_categories"'));assert.ok(source.includes('q.set("is_trading","1")'));assert.ok(source.includes('q.set("is_seller","0")'));assert.ok(source.includes('filterKeys.forEach'))});
test('native company route reuses bound query for page and count',()=>{const s=read('src/lib/localBulk116Products.ts');assert.match(s,/const spec=bulk116CompanyList\(req.url\)/);assert.match(s,/COUNT\(\*\) AS total[\s\S]*spec\.where/);assert.match(s,/ORDER BY \$\{spec.order\} LIMIT \? OFFSET \?/);assert.match(s,/\.\.\.spec.values,spec.limit,spec.offset/);assert.doesNotMatch(read('src/app/v2/api/products/companies/route.ts'),/legacyExpressBridgeRequest/)});
test('underlying table relationship evidence remains unchanged',()=>{const i=read('src/lib/localBulk157ItemCategory.ts');const b=read('src/lib/localBulk144InterestSubcategories.ts');assert.ok(i.includes('buyer_sourcing_interests'));assert.ok(i.includes('item_subcategory_id'));assert.ok(b.includes('buyerinterests.buyer_id'));assert.ok(b.includes('buyerinterests.activity_id'))});
`;
const compareContent=String.raw`import {bulk116CompanyList} from '../src/lib/localBulk116ProductsContracts.mjs';
import {readFileSync} from 'node:fs';
const read=x=>readFileSync(x,'utf8');const url=p=>'http://localhost:3000/v2/api/products/companies?'+new URLSearchParams({status:'1',is_delete:'0',...p});
const checks=[
 ['buyer item_category native relation',()=>!!bulk116CompanyList(url({is_seller:'0',item_category:'1'}))],
 ['buyer item_subcategory native relation',()=>!!bulk116CompanyList(url({is_seller:'0',item_subcategory:'1'}))],
 ['buyer category+type paired to one record',()=>{const x=bulk116CompanyList(url({is_seller:'0',item_category:'1',item_subcategory:'2'}));return x&&x.where.includes('bsi.item_category_id')&&x.where.includes('bsi.item_subcategory_id')}],
 ['trading interest native relation',()=>!!bulk116CompanyList(url({is_trading:'1',interest_sub_categories:'1'}))],
 ['all selected IDs bound as values',()=>{const x=bulk116CompanyList(url({is_trading:'1',interest_sub_categories:'2,3'}));return x&&x.where.includes('?,?')&&x.values.includes(2)&&x.values.includes(3)}],
 ['approved buyer and trader visibility guards',()=>{const a=bulk116CompanyList(url({item_category:'1'}));const b=bulk116CompanyList(url({interest_sub_categories:'1'}));return a?.where.includes('buyer.is_approve=1')&&b?.where.includes('trader.is_approve=1')}],
 ['nonpublic status denied',()=>bulk116CompanyList(url({status:'0'}))===null],
 ['malformed IDs denied',()=>bulk116CompanyList(url({item_subcategory:'-1'}))===null],
 ['unknown parameters denied',()=>bulk116CompanyList(url({other:'1'}))===null],
 ['trading filter visible in UI',()=>read('src/components/public/CompanyListingFilter.tsx').includes('key==="interest_sub_categories"')],
 ['native GET route and no bridge',()=>read('src/app/v2/api/products/companies/route.ts').includes('bulk116Companies')&&!read('src/app/v2/api/products/companies/route.ts').includes('legacyExpressBridgeRequest')],
 ['no raw SQL identifier interpolation from request',()=>read('src/lib/localBulk116ProductsContracts.mjs').includes('BULK228_RELATIONAL_COMPANY_FILTERS')&&!read('src/lib/localBulk116ProductsContracts.mjs').includes('buyerCategory} IN')],
];let pass=0;for(const [label,fn] of checks){let ok=false;try{ok=Boolean(fn())}catch{}console.log((ok?'MATCH ':'DIFF ')+label);pass+=Number(ok)}console.log('BULK228 STATIC: MATCH='+pass+' DIFF='+(checks.length-pass)+' TOTAL='+checks.length+'; no authenticated or Express parity assertion');if(pass!==checks.length)process.exitCode=1;
`;
const httpContent=String.raw`/** BULK228 non-mutating live native company filter probes with real dropdown IDs. */
const base=(process.env.BULK228_NEXT_ORIGIN||'http://127.0.0.1:3000').replace(/\/+$/,'');
const timeout=()=>AbortSignal.timeout(15000);let pass=0,fail=0,skip=0;
async function json(path){const r=await fetch(base+path,{method:'GET',headers:{Accept:'application/json'},signal:timeout()});const data=await r.json().catch(()=>null);return {status:r.status,data}}
const positive=x=>Number.isSafeInteger(Number(x))&&Number(x)>0;
function pick(options,keys=['id']){if(!Array.isArray(options))return null;const val=x=>keys.map(k=>x?.[k]).find(positive);const best=options.find(x=>positive(val(x))&&Number(x.company_count)>0)||options.find(x=>positive(val(x)));return best?Number(val(best)):null}
async function options(name,path){try{const r=await json(path);if(r.status!==200||!Array.isArray(r.data)){console.error('FAIL '+name+': HTTP '+r.status+' / options shape');fail++;return null}console.log('OPTIONS '+name+': '+r.data.length);return r.data}catch(e){console.error('FAIL '+name+': '+e.message);fail++;return null}}
async function listing(name,values){const q=new URLSearchParams({status:'1',is_delete:'0',page:'1',limit:'12',...values});try{const r=await json('/v2/api/products/companies?'+q);if(r.status!==200||!r.data||!Array.isArray(r.data.companies)||!Number.isFinite(Number(r.data.total))){console.error('FAIL '+name+': HTTP '+r.status+', unexpected JSON response');fail++;return}if(r.data.companies.length>12||r.data.companies.length>Number(r.data.total)){console.error('FAIL '+name+': invalid paging totals');fail++;return}console.log('PASS '+name+': 200 companies='+r.data.companies.length+' total='+r.data.total);pass++}catch(e){console.error('FAIL '+name+': '+e.message);fail++}}
const item=await options('item category','/v2/api/item_category/getitem?status=1');const cat=pick(item);
const sub=cat?await options('item subcategory','/v2/api/item_category/getitemtype/'+cat):null;const typ=pick(sub,['id','item_subcategory_id']);
const interests=await options('interest subcategories','/v2/api/interest_sub_categories/count_relation');const intr=pick(interests);
if(cat)await listing('buyer item_category',{is_seller:'0',item_category:String(cat)});else{console.log('SKIP buyer item_category: no valid native ID');skip++}
if(typ)await listing('buyer item_subcategory',{is_seller:'0',item_subcategory:String(typ)});else{console.log('SKIP buyer item_subcategory: no valid native ID');skip++}
if(intr)await listing('trading interest_sub_categories',{is_trading:'1',interest_sub_categories:String(intr)});else{console.log('SKIP trading interest_sub_categories: no valid native ID');skip++}
for(const [label,extra] of [['invalid item category','item_category=not-an-id'],['nonpublic status','status=0&item_category=1']]){try{const r=await fetch(base+'/v2/api/products/companies?'+extra,{method:'GET',signal:timeout()});if(r.status===400){console.log('PASS '+label+': 400');pass++}else{console.error('FAIL '+label+': expected 400 got '+r.status);fail++}}catch(e){console.error('FAIL '+label+': '+e.message);fail++}}
console.log('BULK228 LIVE GET: PASS='+pass+' FAIL='+fail+' SKIP='+skip+'; SELECT-only; no authenticated, writes, or Express parity');if(fail||skip)process.exitCode=1;
`;
const reportContent=`# BULK228 — Buyer and Trading Company Filter Compatibility\n\n`+
`## Routes\n\n`+
`- GET /v2/api/products/companies?status=1&is_seller=0&item_category=<native id>\n`+
`- GET /v2/api/products/companies?status=1&is_seller=0&item_subcategory=<native id>\n`+
`- GET /v2/api/products/companies?status=1&is_trading=1&interest_sub_categories=<native id>\n\n`+
`## Source evidence\n\n`+
`- buyer_sourcing_interests.user_id / item_category_id / item_subcategory_id: referenced by localBulk157ItemCategory.ts\n`+
`- buyerinterests.buyer_id / activity_id: referenced by localBulk144InterestSubcategories.ts\n`+
`- Existing company query spec restricts ci.is_delete, approved active users and binds all query values.\n`+
`- Buyer category and item-type filters use one same-row EXISTS against buyer_sourcing_interests.\n`+
`- Trading interest filter uses buyerinterests joined to approved active trading users.\n`+
`- Trading mode sidebar now exposes Sourcing Interest; Seller and Buyer filter visibility retained.\n\n`+
`## Guardrails\n\n`+
`- No SQL interpolated identifiers from query parameters; IDs pass numeric CSV validation + bound placeholders.\n`+
`- No database writes, schema edits, Express bridge use, QA writes, uploads or changes to original React.\n`+
`- A 200 with total=0 confirms valid SQL/response but does NOT prove matching data or original React parity.\n`+
`- Live HTTP probes derive IDs from native dropdowns; SKIP if no valid IDs instead of fabricating.\n`+
`- Authenticated parity, browser selection behavior and original React comparison still require verification.\n\n`+
`Commands: node --test scripts/bulk228-contract.test.mjs ; node scripts/check-bulk228-http.mjs ; node scripts/compare-bulk228-readonly.mjs ; npm run build.\n`;
stage(tests,testContent);stage(http,httpContent);stage(compare,compareContent);stage(report,reportContent);
const written=[];
try{
 for(const [file,source] of staged){mkdirSync(dirname(abs(file)),{recursive:true});writeFileSync(abs(file),source);written.push(file)}
 const r=spawnSync(process.execPath,['--test',tests],{cwd:root,encoding:'utf8',timeout:35000});
 if(r.stdout)process.stdout.write(r.stdout);if(r.stderr)process.stderr.write(r.stderr);
 must(r.status===0,'contract tests failed ('+r.status+')');
 console.log('BULK228 installed. Changed '+written.length+' files. Run npm run build, live HTTP and static compare.');
}catch(e){for(const f of written.reverse()){const old=before.get(f);if(old===null)unlinkSync(abs(f));else if(old)writeFileSync(abs(f),old)}console.error('BULK228 rollback: original source/test/report bytes restored.');throw e}
