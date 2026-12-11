/** BULK152 source contracts: tests never connect to DB or invoke writes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const root='src/app/v2/api/sub_categories/',base=readFileSync('src/lib/localBulk152SubCategories.ts','utf8');
const routes=[
 ['PUT','[id]/route.ts','updateSubCategory'],['DELETE','[id]/route.ts','deleteSubCategory'],
 ['PATCH','[id]/status/route.ts','patchSubCategory'],['PATCH','[id]/delete_status/route.ts','patchSubCategory'],
 ['POST','categories/route.ts','subCategoriesByCategories'],
];
test('legacy routes include exactly five Part2 signatures',()=>{
 const source=readFileSync('legacy/sourceindia-express/routes/subCategoryRoutes.js','utf8');
 const signatures=[...source.matchAll(/router\.(get|post|put|patch|delete)\('([^']+)'/g)].map(x=>x[1].toUpperCase()+' '+x[2]);
 assert.equal(signatures.length,15);assert.deepEqual(signatures.slice(10),['PUT /:id','DELETE /:id','PATCH /:id/status','PATCH /:id/delete_status','POST /categories']);
});
test('five original Part2 method/path handlers exist',()=>{
 for(const [method,file,fn] of routes){assert.ok(existsSync(root+file),file);const source=readFileSync(root+file,'utf8');assert.ok(source.includes('function '+method+'('),file);assert.ok(source.includes(fn),file);}
});
test('four writes reuse same BULK151 isolated QA gate',()=>{
 for(const name of ['updateSubCategory','deleteSubCategory','patchSubCategory'])assert.ok(base.includes('function '+name+'('),name);
 assert.equal((base.match(/subCategoriesQaGate\(req\)/g)||[]).length,3);
 for(const fragment of ['qaTransaction','beginTransaction','rollback','SOURCEINDIA_SUBCATEGORIES_QA_STORAGE_ROOT','imageExt','flag:\'wx\'','FOR UPDATE'])assert.ok(base.includes(fragment),fragment);
});
test('POST categories stays read-only and implements products/seller counts',()=>{
 const code=base.slice(base.indexOf('export async function subCategoriesByCategories'));
 assert.ok(code.startsWith('export async function'));
 for(const field of ['products p','users u','seller_categories sc','company_info ci','COUNT(DISTINCT u.company_id)','product_count','company_count','getStatus'])assert.ok(code.includes(field),field);
 assert.ok(!code.includes('subCategoriesQaGate'), 'read-only endpoint is not mutation-gated');
 assert.ok(!/\b(INSERT|UPDATE|DELETE)\s+(INTO|FROM|sub_categories)/i.test(code),'no mutations in read endpoint');
});
test('legacy responses are preserved and cleanup requires a matching owned QA upload',()=>{
 for(const fragment of ['Sub Category updated','Sub Category deleted successfully','Status updated','Sub Categories is removed','Sub Category not found'])assert.ok(base.includes(fragment),fragment);
 for(const guard of ["process.env.NODE_ENV==='production'","image.uuid!==match[1]","if(aliases.length)return","if(links.length)return","if(products.length)return","await rename(pending,file)","await unlink(pending)"])assert.ok(base.includes(guard),guard);
});
