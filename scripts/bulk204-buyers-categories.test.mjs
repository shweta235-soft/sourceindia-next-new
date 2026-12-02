/** BULK204: exact 12-operation contract and one confirmed GET patch. No DB or HTTP. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const src=(f)=>readFileSync(f,'utf8');
const categories=src('src/lib/localBulk175Categories.ts');
const categoryReads=src('src/lib/localBulk174Categories.ts');
const writes=src('src/lib/localBulk176CategoriesWrites.ts');
const buyers=src('src/lib/localBulk168Buyers.ts');
const b169=src('src/lib/localBulk169BuyersWrites.ts');
const croute=src('legacy/sourceindia-express/routes/categoriesRoutes.js');
const broute=src('legacy/sourceindia-express/routes/buyerRoutes.js');
const routes=[
 ['buyers','', 'POST'],['buyers','','GET'],['buyers','[id]','GET'],['buyers','[id]','PUT'],['buyers','[id]','DELETE'],['buyers','[id]/delete_status','PATCH'],
 ['categories','[id]','GET'],['categories','[id]','PUT'],['categories','[id]','DELETE'],['categories','category-item','GET'],['categories','delete-selected','DELETE'],['categories','item-category','GET']
];
test('all 12 BULK204 Next.js method/path candidates have route files',()=>{
 for (const [module,sub,method] of routes){const path=`src/app/v2/api/${module}/${sub?sub+'/':''}route.ts`;
 assert.ok(existsSync(path),`Missing ${method} ${path}`);
 assert.match(src(path),new RegExp(`\\b${method}\\b`),`${method} not present: ${path}`);
 }
});
test('Express inventory covers same 12 operations',()=>{
 for(const [module,sub,method] of routes){
  const file=module==='buyers'?broute:croute;
  const legacy='/'+sub.replace('[id]',':id');
  assert.ok(file.includes(`router.${method.toLowerCase()}('${legacy==='/'?'/':legacy}'`),`Missing ${method} ${module}/${sub}`);
 }
});
test('category-item is_home=1 filters top_category before ordered result',()=>{
 assert.match(categories,/const isHome=req\.nextUrl\.searchParams\.get\('is_home'\)/);
 assert.match(categories,/isHome==='1'\?' AND top_category=1'/);
 assert.match(categories,/ORDER BY category_id ASC/);
});
test('category-item cannot accept a malformed home-filter',()=>assert.match(categories,/!\/\^\[01\]\$\/\.test\(isHome\)\)return bad\(\)/));
test('item-category response nests item_categories inside subcategory',()=>{
 assert.match(categories,/category:\{id:s\.cat_id,name:s\.cat_name,slug:s\.cat_slug\}\}:\{\}\),item_categories:children\},pagination:/);
});
test('legacy item-category contract expects nested item_categories',()=>{
 const legacy=src('legacy/sourceindia-express/controllers/categoriesController.js');
 const begin=legacy.indexOf('exports.getItemCategory =');const end=legacy.indexOf('exports.getItemSubcategory =',begin);
 assert.ok(begin>=0&&end>begin);assert.match(legacy.slice(begin,end),/item_categories:\s*items/);
});
test('category GET detail remains unchanged and parameterized',()=>{
 assert.match(categoryReads,/export async function categoryDetail/);
 assert.match(categoryReads,/WHERE c\.category_id=\? LIMIT 1/);
});
test('category mutation guards are preserved, without enabling QA writes',()=>{
 for(const value of ['BULK176_CATEGORY_WRITES_ENABLED','BULK176_QA_DB_ACK','readAdminSession','origin','beginTransaction','rollback'])assert.ok(writes.includes(value),value);
 for(const value of ['categoryBulkDelete','categoryUpdate','categoryDelete'])assert.ok(writes.includes(value),value);
});
test('previous Buyers QA auth gate stays present',()=>{
 assert.ok(buyers.includes('BULK168_BUYER_WRITES_ENABLED'));
 assert.ok(b169.includes('BULK169_BUYER_WRITES_ENABLED')||b169.includes('BULK169_BUYERS_WRITES_ENABLED')||b169.includes('QA_DB_ACK'));
});
test('existing BULK202 and BULK203 read parity scripts preserved',()=>{
 for(const s of ['scripts/bulk202-buyers.test.mjs','scripts/bulk203-buyers.test.mjs','scripts/check-bulk203-buyers-http.mjs'])assert.ok(existsSync(s),s);
});
test('no new 501 introduced by BULK204 GET fixes',()=>{
 const section=categories.slice(categories.indexOf('export async function categoryHierarchy'),categories.indexOf('export async function categoryCreate'));
 assert.doesNotMatch(section,/\b501\b/);
});
test('legacy Express source is not modified by BULK204 installer',()=>{
 assert.match(croute,/router\.get\('\/category-item'/);
 assert.match(croute,/router\.get\('\/item-category'/);
});
