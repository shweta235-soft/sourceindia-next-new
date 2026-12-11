import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
const s=readFileSync('src/lib/localBulk161ItemSubcategory.ts','utf8');
const roots=['route.ts','count/route.ts','server-side/route.ts','product-bar-graph/route.ts','sourcing-interest-bar-graph/route.ts','delete-selected/route.ts','by-selected-category-subcategory-itemcategory/route.ts','[id]/route.ts','by-category-subcategory-itemcategory/[category_id]/[subcategory_id]/[item_category_id]/route.ts','by-category-subcategory-itemcategory-all/[category_id]/[subcategory_id]/[item_category_id]/route.ts'];
test('all 15 item subcategory methods match their 12 native route files',()=>{
 const paths=[...roots,'[id]/status/route.ts','[id]/delete_status/route.ts'];
 const expected=[['GET','POST'],['GET'],['GET'],['GET'],['GET'],['DELETE'],['POST'],['DELETE','GET','PUT'],['GET'],['GET'],['PATCH'],['PATCH']];
 for(const [i,p] of paths.entries()){
   const file='src/app/v2/api/item_sub_category/'+p;
   assert.ok(existsSync(file),p);
   const methods=[...readFileSync(file,'utf8').matchAll(/export async function (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\(/g)].map(m=>m[1]).sort();
   assert.deepEqual(methods,expected[i],p);
 }
});
test('reads use parameter binding and sort allowlist',()=>{assert.match(s,/db\.execute/);assert.match(s,/sortColumns/);assert.match(s,/ORDER BY \$\{order\}/);});
test('write gate production deny + isolated QA identity + long token',()=>{assert.match(s,/NODE_ENV==='production'/);assert.match(s,/QA_DB_NAME/);assert.match(s,/timingSafeEqual/);});
test('bulk soft delete uses item_subcategory_id, transactional writes',()=>{assert.match(s,/beginTransaction/);assert.match(s,/is_delete=1/);assert.match(s,/item_subcategory_id=\?/);});
test('create does not falsely claim upload parity',()=>{assert.match(s,/export async function create/);assert.match(s,/501\)/);});
test('existing modules are not imported by new service',()=>{assert.doesNotMatch(s,/localBulk159Items|localBulk160ItemsWrites|localBulk158ItemCategoryWrites/);});
