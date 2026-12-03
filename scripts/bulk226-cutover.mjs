/** BULK226: fix malformed public listing queries; native-only, no writes, no Express. */
import {existsSync, readFileSync, writeFileSync, mkdirSync, unlinkSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {spawnSync} from 'node:child_process';

const files={
 categories:'src/components/public/CategoriesPage.tsx',
 companies:'src/components/public/CompanyListingFilter.tsx',
 parser:'src/lib/localBulk116ProductsContracts.mjs',
 api:'src/lib/api.ts',
 categoriesRoute:'src/app/v2/api/categories/category-item/route.ts',
 companiesRoute:'src/app/v2/api/products/companies/route.ts',
 categoriesPage:'src/app/categories/page.tsx',
 sellerPage:'src/app/company-list/page.tsx',
 buyerPage:'src/app/buyer-list/page.tsx',
 tradingPage:'src/app/trading-list/page.tsx',
 test:'scripts/bulk226-contract.test.mjs',
 http:'scripts/check-bulk226-http.mjs',
 compare:'scripts/compare-bulk226-readonly.mjs',
 report:'migration/reports/bulk226-public-listing-fix.md',
};
const root=process.cwd(), abs=rel=>join(root,rel), read=rel=>readFileSync(abs(rel),'utf8');
const must=(ok,why)=>{if(!ok)throw Error('BULK226 SAFE STOP: '+why);};
for(const key of ['categories','companies','parser','api','categoriesRoute','companiesRoute','categoriesPage','sellerPage','buyerPage','tradingPage'])
 must(existsSync(abs(files[key])),`Missing ${files[key]}`);
const originals=new Map(), staged=new Map();
function stage(rel,src){
 const old=existsSync(abs(rel))?readFileSync(abs(rel)):null;
 if(old!==null && old.toString('utf8')===src)return;
 if(!originals.has(rel))originals.set(rel,old);
 staged.set(rel,src);
}
const eol=s=>s.includes('\r\n')?'\r\n':'\n';
const normalize=s=>s.replace(/\r\n/g,'\n');

// Inspect actual source before modifying it, including the native route contracts.
const cc=normalize(read(files.categories)), listing=normalize(read(files.companies));
const api=normalize(read(files.api));
const categoryRoute=normalize(read(files.categoriesRoute));
const companyRoute=normalize(read(files.companiesRoute));
must(cc.startsWith('"use client"') && /apiFetch\s*</.test(cc),'Categories component changed or not client-side');
must(/new URLSearchParams\(\{is_delete:"0",status:"1",limit:"12",page:String\(page\)\}\)/.test(listing),
 'Listing page no longer sends the expected public GET filter contract');
must(/\bis_seller\b/.test(listing)&&/\bis_trading\b/.test(listing)&&/\/products\/companies\?/.test(listing),
 'Listing page modes or native companies URL changed');
must(/typeof window/.test(api)&&/\/v2\/api/.test(api)&&/response\.json\(\)/.test(api),
 'Shared API fetch must support browser-native same-origin and JSON; review manually');
must(/categoryHierarchy\(req,\s*['"]category-item['"]\)/.test(categoryRoute),
 'Categories native route handler changed');
must(/bulk116Companies\(req\)/.test(companyRoute),
 'Companies native route handler changed');
for(const [key,mode] of [['categoriesPage','CategoriesPage'],['sellerPage','mode="seller"'],['buyerPage','mode="buyer"'],['tradingPage','mode="trading"']])
 must(read(files[key]).includes(mode),`App page contract changed: ${files[key]}`);

// Fix the exact malformed categories request; don't silently ignore arbitrary invalid limits in native SQL.
{
 const rel=files.categories;let s=read(rel);
 const bad='/categories/category-item?is_delete=0&status=1&limit=undefined&is_home=0';
 const good='/categories/category-item?is_delete=0&status=1&is_home=0';
 const badCount=s.split(bad).length-1,goodCount=s.split(good).length-1;
 must((badCount===1&&goodCount===0)||(badCount===0&&goodCount===1),
  `Expected exactly one old or corrected categories request; found ${badCount} old / ${goodCount} fixed`);
 if(badCount===1)stage(rel,s.replace(bad,good));
}

// Preserve all native company filters; allow the *existing* UI's status=1 only.
// Do not permit status=0 (unpublished users) or arbitrary unknown query keys.
{
 const rel=files.parser;let s=read(rel);
 const match=s.match(/const COMPANY_KEYS\s*=\s*new Set\(\[([^\]]+)\]\);/);
 must(match,'Company query-key allowlist no longer matches source');
 const keys=match[1];
 const statusKey=/(?:^|,)\s*['"]status['"]\s*(?:,|$)/.test(keys);
 if(!statusKey){
  must((keys.match(/['"]is_delete['"]/g)||[]).length===1,'Expected is_delete key once in company allowlist');
  const revised=keys.replace(/(['"]is_delete['"])/,`'status',$1`);
  s=s.replace(match[0],match[0].replace(keys,revised));
 }
 const start=s.indexOf('export function bulk116CompanyList('),end=s.indexOf('export function bulk116CompanyProducts(',start);
 must(start>=0&&end>start,'Native public company list function bounds not found');
 const block=s.slice(start,end);
 const validation="if(q.has('status')&&q.get('status')!=='1')return null;";
 if(!block.includes(validation)){
  const anchor="if(q.has('is_delete')&&q.get('is_delete')!=='0')return null;";
  must(block.split(anchor).length===2,'Company is_delete validation anchor mismatch');
  const replacement=block.replace(anchor,anchor+eol(s)+'  '+validation);
  s=s.slice(0,start)+replacement+s.slice(end);
 }
 stage(rel,s);
}

// Regression tests invoke the real native company's query parser: seller, buyer and trading modes.
const test=String.raw`import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bulk116CompanyList} from '../src/lib/localBulk116ProductsContracts.mjs';
const read=p=>readFileSync(p,'utf8');
const company=(mode)=>{
 const q=new URLSearchParams({is_delete:'0',status:'1',limit:'12',page:'1'});
 if(mode==='seller')q.set('is_seller','1');
 if(mode==='buyer')q.set('is_seller','0');
 if(mode==='trading')q.set('is_trading','1');
 return 'http://localhost:3000/v2/api/products/companies?'+q;
};
test('categories page does not send a nonnumeric limit',()=>{
 const s=read('src/components/public/CategoriesPage.tsx');
 assert.ok(s.includes('/categories/category-item?is_delete=0&status=1&is_home=0'));
 assert.ok(!s.includes('limit=undefined'));
});
test('seller company list matches native filter allowlist',()=>{
 const x=bulk116CompanyList(company('seller'));
 assert.ok(x);assert.equal(x.limit,12);assert.equal(x.page,1);
 assert.match(x.where,/is_seller/);assert.deepEqual(x.values,[1]);
});
test('buyer company list matches native filter allowlist',()=>{
 const x=bulk116CompanyList(company('buyer'));
 assert.ok(x);assert.match(x.where,/is_seller/);assert.deepEqual(x.values,[0]);
});
test('trading company list matches native filter allowlist',()=>{
 const x=bulk116CompanyList(company('trading'));
 assert.ok(x);assert.match(x.where,/is_trading/);assert.deepEqual(x.values,[1]);
});
test('nonpublic status and unknown filters stay denied',()=>{
 for(const extra of ['status=0','status=2','status=undefined','unknown=1']){
  const u=new URL(company('seller'));
  const [k,v]=extra.split('=');u.searchParams.set(k,v);
  assert.equal(bulk116CompanyList(u.href),null,extra);
 }
});
test('native categories and companies GET handlers stay registered',()=>{
 assert.match(read('src/app/v2/api/categories/category-item/route.ts'),/categoryHierarchy\(req,\s*['"]category-item['"]\)/);
 assert.match(read('src/app/v2/api/products/companies/route.ts'),/bulk116Companies\(req\)/);
});
test('shared browser fetch uses native same-origin JSON, no bridge dependency',()=>{
 const a=read('src/lib/api.ts');
 assert.match(a,/typeof window/);assert.match(a,/\/v2\/api/);assert.match(a,/response\.json\(\)/);
 assert.doesNotMatch(a,/legacyExpressBridgeRequest/);
});
test('all four page routes keep the intended client components/modes',()=>{
 assert.match(read('src/app/categories/page.tsx'),/CategoriesPage/);
 for(const [route,mode] of [['company-list','seller'],['buyer-list','buyer'],['trading-list','trading']]){
  assert.ok(read('src/app/'+route+'/page.tsx').includes('mode="'+mode+'"'));
 }
});
test('listing retains protected native query and response contract',()=>{
 const s=read('src/components/public/CompanyListingFilter.tsx');
 assert.ok(s.includes('status:"1"'));
 assert.ok(s.includes('/products/companies?'));
 assert.ok(s.includes('data?.companies'));
 assert.ok(s.includes('data?.total'));
 const native=read('src/lib/localBulk116Products.ts');
 assert.ok(native.includes('bulk116CompanyList(req.url)'));
 assert.ok(native.includes('companies:rows.map'));
});
`;
const compare=String.raw`import {readFileSync} from 'node:fs';
import {bulk116CompanyList} from '../src/lib/localBulk116ProductsContracts.mjs';
const read=x=>readFileSync(x,'utf8');
const checks=[
 ['categories valid native GET request',()=>read('src/components/public/CategoriesPage.tsx').includes('/categories/category-item?is_delete=0&status=1&is_home=0')],
 ['seller GET filter accepted',()=>Boolean(bulk116CompanyList('http://localhost/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_seller=1'))],
 ['buyer GET filter accepted',()=>Boolean(bulk116CompanyList('http://localhost/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_seller=0'))],
 ['trading GET filter accepted',()=>Boolean(bulk116CompanyList('http://localhost/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_trading=1'))],
 ['nonpublic statuses rejected',()=>bulk116CompanyList('http://localhost/v2/api/products/companies?status=0')===null],
 ['public categories route native',()=>read('src/app/v2/api/categories/category-item/route.ts').includes('categoryHierarchy')],
 ['public companies route native',()=>read('src/app/v2/api/products/companies/route.ts').includes('bulk116Companies')],
 ['shared browser api uses same origin',()=>read('src/lib/api.ts').includes('nativeApiPath')&&read('src/lib/api.ts').includes('typeof window')],
];let pass=0;
for(const [label,fn] of checks){const ok=fn();console.log((ok?'MATCH ':'DIFF ')+label);if(ok)pass++}
console.log('BULK226 STATIC: MATCH='+pass+' DIFF='+(checks.length-pass)+' TOTAL='+checks.length+'; no authenticated/database parity');
if(pass!==checks.length)process.exitCode=1;
`;
const http=String.raw`/** BULK226: only GET to the four public APIs; no writes, account data or secrets. */
const origin=(process.env.BULK226_NEXT_ORIGIN||'http://127.0.0.1:3000').replace(/\/+$/,'');
const probes=[
 ['categories','/v2/api/categories/category-item?is_delete=0&status=1&is_home=0',x=>Array.isArray(x)],
 ['company-list','/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_seller=1',x=>x&&Array.isArray(x.companies)&&typeof x.total==='number'],
 ['buyer-list','/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_seller=0',x=>x&&Array.isArray(x.companies)&&typeof x.total==='number'],
 ['trading-list','/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_trading=1',x=>x&&Array.isArray(x.companies)&&typeof x.total==='number'],
];let pass=0;
for(const [name,path,shape] of probes){
 try{
  const r=await fetch(origin+path,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
  const type=r.headers.get('content-type')||'';
  const data=type.includes('application/json')?await r.json():null;
  if(r.status===200&&shape(data)){
   console.log('PASS '+name+': 200 native JSON shape'+(name==='categories'?' categories='+(data.length):' total='+data.total));pass++;
  }else{
   const detail=data&&typeof data==='object'&&typeof(data.message??data.error)==='string'?(data.message??data.error):'not a matching JSON response';
   console.error('FAIL '+name+': HTTP '+r.status+'; '+String(detail).slice(0,130));
  }
 }catch(e){console.error('FAIL '+name+': '+(e instanceof Error?e.message:String(e)))}
}
console.log('BULK226 LIVE PUBLIC GET: PASS='+pass+' FAIL='+(probes.length-pass)+' TOTAL='+probes.length+'; no writes');
if(pass!==probes.length)process.exitCode=1;
`;
const report=`# BULK226 — Public categories + company/buyer/trading list native GET fixes

- Root cause 1: CategoriesPage previously sent \`limit=undefined\`, rejected by native numeric pagination.
- Root cause 2: CompanyListingFilter sends \`status=1\`; the native \`bulk116CompanyList\` allowlist omitted the \`status\` key.
- Correction: remove malformed client limit; allow only \`status=1\` for public company queries. Deny other statuses.
- Scope: src/components/public/CategoriesPage.tsx and src/lib/localBulk116ProductsContracts.mjs.
- Inspected but unchanged: src/lib/api.ts, page.tsx for all four routes, category-item and products/companies native routes.
- This does not relax public visibility predicates, change schemas, call Express, or run writes.
- Local contract tests: node --test scripts/bulk226-contract.test.mjs
- Static checks: node scripts/compare-bulk226-readonly.mjs
- Live read-only checks (with Next.js running): node scripts/check-bulk226-http.mjs
- Required for functional confirmation: four HTTP 200 JSON response shapes and populated data if the local DB has matching records.
- If HTTP returns 503: verify local DB configuration/connectivity or native SQL schema, not the legacy Express bridge.
`;
stage(files.test,test);stage(files.compare,compare);stage(files.http,http);stage(files.report,report);

const changed=[];
try{
 for(const [rel,body] of staged){
  const p=abs(rel);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,body,{encoding:'utf8'});changed.push(rel);
 }
 const result=spawnSync(process.execPath,['--test',files.test],{cwd:root,encoding:'utf8',timeout:35000});
 if(result.stdout)process.stdout.write(result.stdout);
 if(result.stderr)process.stderr.write(result.stderr);
 must(result.status===0,`Contract tests failed (exit=${result.status})`);
 console.log('BULK226 installed and contract tests PASS; changed '+changed.length+' file(s).');
 console.log('Run npm run build; node scripts/check-bulk226-http.mjs; node scripts/compare-bulk226-readonly.mjs');
}catch(e){
 for(const rel of changed.reverse()){
  const prior=originals.get(rel);if(prior===null)unlinkSync(abs(rel));else if(prior!==undefined)writeFileSync(abs(rel),prior);
 }
 console.error('BULK226 rollback: previous source/scripts restored.');throw e;
}
