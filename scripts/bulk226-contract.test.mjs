import test from 'node:test';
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
