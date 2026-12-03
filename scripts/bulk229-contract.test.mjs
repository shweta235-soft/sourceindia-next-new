/** BULK229: read-only company listing filter contract regression. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bulk116CompanyList} from '../src/lib/localBulk116ProductsContracts.mjs';

const read = path => readFileSync(path,'utf8');
const uri = params => 'http://127.0.0.1:3000/v2/api/products/companies?'+new URLSearchParams({status:'1',is_delete:'0',limit:'12',page:'1',...params});
const query = params => bulk116CompanyList(uri(params));

for (const [label,key,value] of [['seller','is_seller','1'],['buyer','is_seller','0'],['trading','is_trading','1']]) {
 test(`${label} unfiltered company mode has approved public scope`,()=>{
  const s=query({[key]:value});assert.ok(s);assert.equal(s.limit,12);assert.equal(s.offset,0);
  assert.match(s.where,/ci\.is_delete\s*=\s*0/);
  assert.match(s.where,/ux\.status=1 AND ux\.is_delete=0 AND ux\.is_approve=1/);
  assert.match(s.where,/u2\.(?:is_seller|is_trading) IN \(\?\)/);
  assert.equal(s.values.at(-1),Number(value));
 });
}

test('buyer item category SQL relation is parameterized',()=>{
 const s=query({is_seller:'0',item_category:'123'});assert.ok(s);
 assert.match(s.where,/EXISTS \(SELECT 1 FROM users buyer INNER JOIN buyer_sourcing_interests bsi/);
 assert.match(s.where,/bsi\.item_category_id IN \(\?\)/);
 assert.match(s.where,/buyer\.is_approve=1 AND buyer\.is_seller=0/);
 assert.ok(s.values.includes(123));assert.ok(!s.where.includes('123'));
});
test('buyer item type SQL relation is parameterized',()=>{
 const s=query({is_seller:'0',item_subcategory:'234'});assert.ok(s);
 assert.match(s.where,/bsi\.item_subcategory_id IN \(\?\)/);
 assert.ok(s.values.includes(234));assert.ok(!s.where.includes('234'));
});
test('buyer category + item type pair must be in the same sourcing row',()=>{
 const s=query({is_seller:'0',item_category:'123',item_subcategory:'234'});assert.ok(s);
 assert.equal((s.where.match(/buyer_sourcing_interests bsi/g)||[]).length,1);
 assert.match(s.where,/bsi\.item_category_id IN \(\?\).*AND bsi\.item_subcategory_id IN \(\?\)/);
 assert.ok(s.values.includes(123)&&s.values.includes(234));
});
test('trading interest relation is parameterized and approved',()=>{
 const s=query({is_trading:'1',interest_sub_categories:'345'});assert.ok(s);
 assert.match(s.where,/buyerinterests bi ON bi\.buyer_id=trader\.user_id/);
 assert.match(s.where,/trader\.is_trading=1 AND bi\.activity_id IN \(\?\)/);
 assert.ok(s.values.includes(345));assert.ok(!s.where.includes('345'));
});
test('pagination has stable ordering and preserves filters',()=>{
 const first=query({is_seller:'0',item_category:'123'}),second=query({is_seller:'0',item_category:'123',page:'2'});
 assert.ok(first&&second);assert.equal(first.offset,0);assert.equal(second.offset,12);
 assert.equal(second.limit,first.limit);assert.deepEqual(second.values,first.values);
 assert.equal(second.where,first.where);assert.match(first.order,/ci\.company_id DESC/);
});
test('invalid and private filters remain denied',()=>{
 for(const params of [{status:'0'},{is_delete:'1'},{unknown:'1'},{item_category:'-1'},{item_subcategory:'0'},{interest_sub_categories:'nope'},{page:'0'},{limit:'100000'}]) assert.equal(query(params),null,JSON.stringify(params));
});
test('native company SQL count and page queries reuse the same where and values',()=>{
 const source=read('src/lib/localBulk116Products.ts');
 assert.match(source,/const spec=bulk116CompanyList\(req\.url\)/);
 assert.match(source,/COUNT\(\*\) AS total[\s\S]*?WHERE \$\{spec\.where\}`\s*,\s*spec\.values/);
 assert.match(source,/ORDER BY \$\{spec\.order\} LIMIT \? OFFSET \?`\s*,\s*\[\.\.\.spec\.values,spec\.limit,spec\.offset\]/);
 assert.match(source,/return reply\(\{total:Number\(counts\[0\]\?\.total\?\?0\),companies:/);
});
test('UI has intended seller, buyer, trading routes and visible trading filter',()=>{
 const source=read('src/components/public/CompanyListingFilter.tsx');
 assert.match(source,/if\(mode==="seller"\)q\.set\("is_seller","1"\)/);
 assert.match(source,/if\(mode==="buyer"\)q\.set\("is_seller","0"\)/);
 assert.match(source,/if\(mode==="trading"\)q\.set\("is_trading","1"\)/);
 assert.match(source,/key==="interest_sub_categories"/);
 assert.match(source,/apiFetch<ApiResult>\(`\/products\/companies\?\$\{q\}`\)/);
});
test('native company route and bridge default-deny remain separate',()=>{
 const route=read('src/app/v2/api/products/companies/route.ts');
 const bridge=read('src/app/v2/api/[...legacy]/route.ts');
 const parser=read('src/lib/localBulk116ProductsContracts.mjs');
 assert.match(route,/bulk116Companies/);assert.doesNotMatch(route,/legacyExpressBridgeRequest/);
 assert.match(bridge,/SOURCEINDIA_LEGACY_BRIDGE_ENABLED/);
 assert.match(bridge,/defaultDeny/);
 assert.match(parser,/BULK228_RELATIONAL_COMPANY_FILTERS/);
});