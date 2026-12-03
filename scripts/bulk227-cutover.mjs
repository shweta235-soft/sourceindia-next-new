/** BULK227: public listing filter native route audit and core-activity status fix.
 * No database writes, Express, git worktrees, npm ci or schema changes.
 */
import {existsSync,readFileSync,writeFileSync,mkdirSync,unlinkSync,readdirSync,statSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=process.cwd();
const source='src/lib/localBulk118PublicReads.ts';
const ui='src/components/public/CompanyListingFilter.tsx';
const api='src/lib/api.ts';
const test='scripts/bulk227-contract.test.mjs';
const http='scripts/check-bulk227-http.mjs';
const compare='scripts/compare-bulk227-readonly.mjs';
const report='migration/reports/bulk227-public-listing-filters.md';
const abs=p=>join(root,p),read=p=>readFileSync(abs(p),'utf8');
const must=(ok,reason)=>{if(!ok)throw Error('BULK227 SAFE STOP: '+reason)};
for(const p of [source,ui,api,'src/app/v2/api/core_activities/route.ts','src/app/v2/api/categories/product-categories/route.ts','src/app/v2/api/interest_sub_categories/count_relation/route.ts','src/app/v2/api/item_category/getitem/route.ts','src/app/v2/api/sub_categories/categories/route.ts','src/lib/localBulk152SubCategories.ts','src/lib/localBulk116ProductsContracts.mjs'])must(existsSync(abs(p)),`Required source missing: ${p}`);
const component=read(ui);must(component.startsWith('"use client"')&&component.includes('apiFetch'), 'Public filters component changed');
for(const segment of ['/categories/product-categories','/core_activities','/location/states/101','/interest_sub_categories/count_relation','/item_category/getitem','/sub_categories/categories','/activities/coreactivity/','/item_category/getitemtype/'])must(component.includes(segment),`UI no longer references ${segment}`);
const src=read(source);
const start=src.indexOf('export async function getCoreActivities('),end=src.indexOf('export async function getCoreActivityCount(',start);
must(start>=0&&end>start,'Cannot delimit native getCoreActivities function');
let block=src.slice(start,end);
const already=/parseFlag\(req,\s*['"]status['"]\)/.test(block)&&block.includes('ca.status=?');
if(!already){
  const head="const deleted = parseFlag(req, 'is_delete'); if (deleted === null) return invalid();";
  const oldFrom="FROM core_activities ca ${deleted === undefined ? '' : 'WHERE ca.is_delete=?'}";
  const oldArgs="ORDER BY ca.core_activity_id ASC`, deleted === undefined ? [] : [deleted]);";
  must(block.split(head).length===2,'getCoreActivities validation source anchor mismatch');
  must(block.split(oldFrom).length===2,'getCoreActivities SQL WHERE anchor mismatch');
  must(block.split(oldArgs).length===2,'getCoreActivities bound-values anchor mismatch');
  block=block.replace(head,"const deleted = parseFlag(req, 'is_delete'), status = parseFlag(req, 'status'); if (deleted === null || status === null) return invalid();");
  const nl=block.includes('\r\n')?'\r\n':'\n';
  block=block.replace(/  try \{\r?\n/,"  const conditions: string[] = []; const args: number[] = [];"+nl+"  if (deleted !== undefined) { conditions.push('ca.is_delete=?'); args.push(deleted); }"+nl+"  if (status !== undefined) { conditions.push('ca.status=?'); args.push(status); }"+nl+"  try {"+nl);
  must(block.includes("conditions.push('ca.status=?')"),'Bound status SQL was not injected');
  block=block.replace(oldFrom,"FROM core_activities ca ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}");
  block=block.replace(oldArgs,'ORDER BY ca.core_activity_id ASC`, args);');
}
const updated=src.slice(0,start)+block+src.slice(end);
const validate=()=>{
  const s=updated.slice(start,updated.indexOf('export async function getCoreActivityCount(',start));
  must(/parseFlag\(req,\s*['"]status['"]\)/.test(s)&&s.includes("conditions.push('ca.status=?')"),'New status is not independently validated and bound');
  must(s.includes('conditions.join(')&&s.includes('args);'),'SQL query did not retain bound parameters');
  must(s.includes("conditions.push('ca.is_delete=?')"),'Existing is_delete filter lost');
  must(!s.includes('legacyExpressBridge'),'Bridge reference introduced');
};validate();
// Native route presence — dynamic route folders may use different parameter names.
function nativeRouteTree(base){
 const dir=abs(base);if(!existsSync(dir))return [];
 const found=[];
 function walk(p){for(const entry of readdirSync(p,{withFileTypes:true})){const f=join(p,entry.name);if(entry.isDirectory())walk(f);else if(entry.isFile()&&entry.name==='route.ts')found.push(f)}}
 walk(dir);return found;
}
for(const dir of ['src/app/v2/api/activities/coreactivity','src/app/v2/api/item_category/getitemtype','src/app/v2/api/location/states']){
 const found=nativeRouteTree(dir);must(found.length>0,`No native dynamic handler under ${dir}; bridge-off would fail`);
 must(found.some(p=>/export\s+(?:async\s+)?(?:function\s+GET|const\s+GET)/.test(readFileSync(p,'utf8'))),`Dynamic route lacks GET: ${dir}`);
}
const reader=read('src/lib/localBulk152SubCategories.ts');
const postStart=reader.indexOf('export async function subCategoriesByCategories(');
must(postStart>=0&&reader.slice(postStart).includes('await db.execute')&&!/\b(?:INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER)\s+(?:INTO\s+|FROM\s+|TABLE\s+)?(?:sub_categories|products|company_info|users)\b/i.test(reader.slice(postStart)),'The dependent POST is no longer proven SELECT-only');
const before=new Map(),staged=new Map();
function stage(rel,value){const old=existsSync(abs(rel))?readFileSync(abs(rel)):null;if(old&&old.toString('utf8')===value)return;before.set(rel,old);staged.set(rel,value)}
if(updated!==src)stage(source,updated);
const testContent=String.raw`import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {bulk116CompanyList} from '../src/lib/localBulk116ProductsContracts.mjs';
const read=p=>readFileSync(p,'utf8');
const ui=read('src/components/public/CompanyListingFilter.tsx');
const core=read('src/lib/localBulk118PublicReads.ts');
const body=core.slice(core.indexOf('export async function getCoreActivities('),core.indexOf('export async function getCoreActivityCount('));
function route(dir){const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(join(d,x.name)):x.isFile()&&x.name==='route.ts'?[join(d,x.name)]:[]);return existsSync(dir)?walk(dir):[];}
test('all eight dependent filter endpoints are referenced by the client',()=>{for(const path of ['/categories/product-categories','/core_activities','/location/states/101','/interest_sub_categories/count_relation','/item_category/getitem','/sub_categories/categories','/activities/coreactivity/','/item_category/getitemtype/'])assert.ok(ui.includes(path),path)});
test('core-activity status=1 is validated and applied with bound SQL',()=>{assert.match(body,/parseFlag\(req,\s*['"]status['"]\)/);assert.ok(body.includes("conditions.push('ca.status=?')"));assert.ok(body.includes('args);'))});
test('deleted core activity filtering remains bound and optional',()=>{assert.match(body,/parseFlag\(req,\s*['"]is_delete['"]\)/);assert.ok(body.includes("conditions.push('ca.is_delete=?')"));assert.ok(body.includes('conditions.length'))});
test('native GET handlers exist for all static filter options',()=>{for(const [path,fn] of [['categories/product-categories','categoryProductCategories'],['core_activities','getCoreActivities'],['interest_sub_categories/count_relation','interestSubcategoriesCountRelation'],['item_category/getitem','getItemCategories']]){const txt=read('src/app/v2/api/'+path+'/route.ts');assert.ok(txt.includes(fn)&&!txt.includes('legacyExpressBridgeRequest'),path)}});
test('three dependent dynamic GET routes exist without legacy delegation',()=>{for(const dir of ['location/states','activities/coreactivity','item_category/getitemtype']){const routes=route('src/app/v2/api/'+dir);assert.ok(routes.length>0,dir);assert.ok(routes.some(p=>/export\s+(?:async\s+)?(?:function\s+GET|const\s+GET)/.test(read(p))&&!read(p).includes('legacyExpressBridgeRequest')),dir)}});
test('dependent subcategory POST remains read-only and categories-bound',()=>{const r=read('src/app/v2/api/sub_categories/categories/route.ts');const h=read('src/lib/localBulk152SubCategories.ts');const method=h.slice(h.indexOf('export async function subCategoriesByCategories('));assert.match(r,/export\s+function\s+POST/);assert.match(method,/SELECT/);assert.match(method,/\bcategory\s+IN\s*\(\$\{marks\}\)/);assert.doesNotMatch(method,/\b(?:INSERT|UPDATE|DELETE)\s+(?:INTO\s+|FROM\s+)?(?:sub_categories|products|users)\b/i)});
test('native public company query still restricts status and private records',()=>{const ok=bulk116CompanyList('http://localhost/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_seller=1');assert.ok(ok);assert.match(ok.where,/ci\.is_delete\s*=\s*0/);assert.equal(bulk116CompanyList('http://localhost/v2/api/products/companies?status=0'),null)});
test('shared browser API stays same-origin and Express bridge disabled',()=>{const s=read('src/lib/api.ts');assert.match(s,/typeof window/);assert.match(s,/\/v2\/api/);assert.doesNotMatch(s,/legacyExpressBridgeRequest/)});
test('known buyer-interest company filters remain an explicit follow-up, not silently widened',()=>{const s=read('src/lib/localBulk116ProductsContracts.mjs');for(const key of ['item_category','item_subcategory','interest_sub_categories']){assert.equal(bulk116CompanyList('http://localhost/v2/api/products/companies?is_delete=0&status=1&'+key+'=1'),null,key)}});
`;
const compareContent=String.raw`import {readFileSync} from 'node:fs';
import {bulk116CompanyList} from '../src/lib/localBulk116ProductsContracts.mjs';
const read=p=>readFileSync(p,'utf8');const ui=read('src/components/public/CompanyListingFilter.tsx');const core=read('src/lib/localBulk118PublicReads.ts');
const fn=core.slice(core.indexOf('export async function getCoreActivities('),core.indexOf('export async function getCoreActivityCount('));
const checks=[
 ['core-activity active status now bound',()=>fn.includes("conditions.push('ca.status=?')")],
 ['existing deleted filter preserved',()=>fn.includes("conditions.push('ca.is_delete=?')")],
 ['public category options use native route',()=>ui.includes('/categories/product-categories')],
 ['public core-activity options use native route',()=>ui.includes('/core_activities?is_delete=0&status=1')],
 ['public state options use native route',()=>ui.includes('/location/states/101')],
 ['public sourcing-interest options use native route',()=>ui.includes('/interest_sub_categories/count_relation')],
 ['public item-category options use native route',()=>ui.includes('/item_category/getitem?status=1')],
 ['subcategory read-only POST wired',()=>ui.includes('/sub_categories/categories')],
 ['activity dependent GET wired',()=>ui.includes('/activities/coreactivity/')],
 ['item-type dependent GET wired',()=>ui.includes('/item_category/getitemtype/')],
 ['company query retains private-record predicates',()=>!!bulk116CompanyList('http://localhost/v2/api/products/companies?is_delete=0&status=1&is_seller=1')],
 ['unimplemented buyer-interest company filters remain fail-closed',()=>bulk116CompanyList('http://localhost/v2/api/products/companies?status=1&item_category=1')===null],
];let passed=0;for(const [label,fn] of checks){const ok=Boolean(fn());console.log((ok?'MATCH ':'DIFF ')+label);if(ok)passed++}
console.log('BULK227 STATIC: MATCH='+passed+' DIFF='+(checks.length-passed)+' TOTAL='+checks.length+'; buyer-interest company filtering NOT implemented, no live parity claim');if(passed!==checks.length)process.exitCode=1;
`;
const httpContent=String.raw`/** BULK227 real native filter options probe. Read-only POST /sub_categories/categories is SELECT-only. */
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
`;
const reportContent=`# BULK227 — Public Listing Filters: Native Options and Core Status\n\n`+
`Scope: 8 dependent filter endpoints referenced by CompanyListingFilter.tsx.\n\n`+
`- Fixed: core_activities GET with explicit status=1 now adds a bound SQL condition, alongside is_delete; requests without status retain the original response scope.\n`+
`- Inspected: native category, states, sourcing-interest, item-category, sub-category POST (read-only SELECT), activity and item-type handlers.\n`+
`- Verified static native handler presence via local route file checks; Express bridge remains default-deny.\n`+
`- Important outstanding functional blocker: buyer/trading company search selection with item_category, item_subcategory, or interest_sub_categories is still intentionally rejected by bulk116CompanyList, pending relationship and permission parity. This installer does NOT guess those relationships or broaden private company access.\n`+
`- Dynamic endpoint integration uses actual IDs from native dropdown GETs; missing data yields SKIP rather than fabricated IDs.\n`+
`- Run: node --test scripts/bulk227-contract.test.mjs ; node scripts/check-bulk227-http.mjs ; node scripts/compare-bulk227-readonly.mjs ; npm run build.\n`+
`- Passing static tests is not full browser/filter/DB parity.\n`;
stage(test,testContent);stage(compare,compareContent);stage(http,httpContent);stage(report,reportContent);
const changed=[];
try{
 for(const [rel,content] of staged){const p=abs(rel);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,content);changed.push(rel)}
 const result=spawnSync(process.execPath,['--test',test],{cwd:root,encoding:'utf8',timeout:35000});
 if(result.stdout)process.stdout.write(result.stdout);if(result.stderr)process.stderr.write(result.stderr);
 must(result.status===0,'Embedded contract tests failed ('+result.status+')');
 console.log('BULK227 installed; contract tests PASS; changed '+changed.length+' files.');
 console.log('Run npm run build, then node scripts/check-bulk227-http.mjs and node scripts/compare-bulk227-readonly.mjs');
}catch(e){for(const rel of changed.reverse()){const old=before.get(rel);if(old===null)unlinkSync(abs(rel));else if(old!==undefined)writeFileSync(abs(rel),old)}console.error('BULK227 rollback: source/test/report bytes restored.');throw e}
