/** BULK151 source contracts — read-only, no DB or HTTP writes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
const root='src/app/v2/api/sub_categories';
const source=readFileSync('src/lib/localBulk151SubCategories.ts','utf8');
const original=readFileSync('legacy/sourceindia-express/routes/subCategoryRoutes.js','utf8');
const signatures=[
 ['POST','/','route.ts','createSubCategory'],
 ['GET','/count','count/route.ts','countSubCategories'],
 ['GET','/','route.ts','listSubCategories'],
 ['GET','/server-side','server-side/route.ts','serverSideSubCategories'],
 ['DELETE','/delete-selected','delete-selected/route.ts','deleteSelectedSubCategories'],
 ['GET','/product-bar-graph','product-bar-graph/route.ts','productSubCategoryGraph'],
 ['GET','/seller-bar-graph','seller-bar-graph/route.ts','sellerSubCategoryGraph'],
 ['GET','/category/:category','category/[category]/route.ts','byCategory'],
 ['GET','/category-all/:category','category-all/[category]/route.ts','byCategory'],
 ['GET','/:id','[id]/route.ts','getSubCategory'],
];
test('BULK151: original module has 15 registrations and Part1 covers the exact first ten',()=>{
 const all=[...original.matchAll(/router\.(get|post|put|patch|delete)\('([^']+)'/g)].map(m=>[m[1].toUpperCase(),m[2]]);
 assert.equal(all.length,15);assert.deepEqual(all.slice(0,10),signatures.map(x=>x.slice(0,2)));
});
test('BULK151: 10 methods mapped to native Next handlers',()=>{
 for(const [method,,file,fn] of signatures){const name=resolve(root,file);assert.ok(existsSync(name),name);const code=readFileSync(name,'utf8');assert.ok(code.includes(`function ${method}(`),`${name}: missing ${method}`);assert.ok(code.includes(fn),`${name}: missing ${fn}`);}
});
test('BULK151: core exposes every Part1 native handler and graph joins',()=>{
 for(const signature of signatures){assert.ok(source.includes(`function ${signature[3]}(`),`Missing ${signature[3]}`);}
 for(const clause of ['excludeSellerSubCategories','excludeProductSubCategories','seller_categories','products','getDeleted','category_name','Approved','Unapproved','Sellers'])assert.ok(source.includes(clause),clause);
});
test('BULK151: write gates deny production and enforce isolated QA database and storage',()=>{
 for(const clause of ["env.NODE_ENV==='production'","SOURCEINDIA_SUBCATEGORIES_QA_WRITES_ENABLED","SOURCEINDIA_SUBCATEGORIES_QA_DB_NAME","SOURCEINDIA_SUBCATEGORIES_QA_STORAGE_ROOT","timingSafeEqual",'qaRoot(env)','beginTransaction','rollback()',"WHERE sub_category_id IN",'MAX_IMAGE'])assert.ok(source.includes(clause),clause);
 assert.ok(readFileSync(resolve(root,'route.ts'),'utf8').includes('createSubCategory'));
 assert.ok(readFileSync(resolve(root,'delete-selected/route.ts'),'utf8').includes('deleteSelectedSubCategories'));
});
test('BULK151: image creation is bounded, verifies content signatures and owns UUID paths',()=>{
 for(const clause of ["flag:'wx'",'imageExt','randomUUID()','upload/sub_category/','writeFile','unlink','DUPLICATE_NAME','category_conflict_logs'])assert.ok(source.includes(clause),clause);
});
