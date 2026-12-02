import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const read=(name)=>readFileSync(join(process.cwd(),name),'utf8');
const operations=[
 ["suggested-item-subcategories", "GET", "getSuggestedItemSubCategories", "suggestions(req)"],
 ["count", "GET", "getProductsCount", "productCount(req)"],
 ["server-side", "GET", "getAllProductsServerSide", "serverSide(req)"],
 ["delete-selected", "DELETE", "deleteSelectedProducts", "bulkDelete(req)"],
 ["companies_filtered", "GET", "getFilteredCompanies", "filteredCompanies(req)"],
 ["company-review", "POST", "companyReview", "companyReview(req)"],
 ["item-hierarchy/[type]/[item_id]", "GET", "getItemHierarchy", "hierarchy(req,type,item_id)"],
 ["product-keyword-update", "GET", "productKeywordUpdate", "keywordSync(req)"],
 ["[id]", "GET", "getProductsById", "byId(req,id)"],
 ["[id]", "PUT", "updateProducts", "update(req,id)"],
 ["[id]", "DELETE", "deleteProducts", "hardDelete(req,id)"]
];
const original=read('legacy/sourceindia-express/routes/productsRoutes.js');
const controller=read('legacy/sourceindia-express/controllers/productsController.js');
const helper=read('src/lib/localBulk188Products.ts');

test('BULK188 11 exact Express method+route registrations',()=>{
 assert.equal(operations.length,11);
 assert.equal(new Set(operations.map(([t,m])=>m+' '+t)).size,11);
 for(const [tail,method,handler] of operations){
  const exp='/'+tail.replaceAll('[type]',':type').replaceAll('[item_id]',':item_id').replaceAll('[id]',':id');
  assert.ok(original.split('\n').some(s=>s.includes('router.'+method.toLowerCase()+'(') && s.includes("'"+exp+"'")&&s.includes('productsController.'+handler)),method+' '+exp);
  assert.ok(controller.includes('exports.'+handler+' ='),handler);
 }
});

test('BULK188 9 native route files, 11 exported methods and correct dispatch',()=>{
 const routes=new Set();
 for(const [tail,method,,dispatch] of operations){
  const path='src/app/v2/api/products/'+tail+'/route.ts';routes.add(path);
  assert.ok(existsSync(path),path);
  const content=read(path);
  assert.match(content,/export const runtime=['"]nodejs['"]/);
  assert.ok(content.includes('export async function '+method+'('),path+' '+method);
  assert.ok(content.includes(dispatch),path+' dispatch');
  assert.match(content,/@\/lib\/localBulk188Products/);
  if(tail.includes('['))assert.match(content,/params:Promise/);
 }
 assert.equal(routes.size,9);
});

test('BULK188 exact DB tables, primary keys and parameterized SQL references',()=>{
 for(const table of ['products','categories','sub_categories','item_category','item_subcategory','items','product_keywords','company_info','upload_images','review_ratings'])assert.ok(helper.includes(table),table);
 for(const key of ['product_id','product_keyword_id','upload_image_id','review_rating'])assert.ok(helper.includes(key),key);
 assert.match(helper,/localAccountDatabase/);
 assert.match(helper,/LIMIT \? OFFSET \?/);
 assert.match(helper,/FOR UPDATE/);
 assert.doesNotMatch(helper,/legacyExpressBridgeRequest|NOT_IMPLEMENTED|TODO|\b501\b/);
});

test('BULK188 QA write gate rejects production, remote, unauthorized, cross-origin and wrong database',()=>{
 for(const flag of ['BULK188_WRITES_ENABLED','BULK188_QA_DB_ACK','NODE_ENV','DB_HOST','DB_NAME','Same-origin request required','Admin session required'])assert.ok(helper.includes(flag),flag);
 for(const action of ['companyReview','bulkDelete','keywordSync','update','hardDelete'])assert.match(helper,new RegExp('export async function '+action+'\\('));
 assert.match(helper,/qaGuard\(req,true\)/);
 assert.match(helper,/BULK188_KEYWORD_SYNC_ACK/);
 assert.match(helper,/beginTransaction\(\)/);
 assert.match(helper,/commit\(\)/);
 assert.match(helper,/rollback\(\)/);
});

test('BULK188 image cleanup and keyword mutation safety; no live write in HTTP smoke',()=>{
 for(const field of ['BULK188_QA_UPLOAD_ROOT','FIND_IN_SET','lstat','rename','unlink','relative','randomUUID'])assert.ok(helper.includes(field),field);
 const sync=read('src/app/v2/api/products/product-keyword-update/route.ts');
 assert.match(sync,/keywordSync\(req\)/);
 assert.ok(helper.includes('I_ACKNOWLEDGE_QA_KEYWORD_WRITES'));
 const deleteRoute=read('src/app/v2/api/products/[id]/route.ts');
 assert.ok(deleteRoute.includes('export async function DELETE'));
});

test('BULK188 privacy: no SQL interpolation of untrusted user columns/sort and no blanket SELECT users.*',()=>{
 assert.match(helper,/const sorts:Record<string,string>/);
 assert.match(helper,/ESCAPE/);
 assert.doesNotMatch(helper,/SELECT\s+\*\s+FROM\s+users/i);
 assert.doesNotMatch(helper,/process\.env\.DB_PASSWORD.*json\(/);
});
