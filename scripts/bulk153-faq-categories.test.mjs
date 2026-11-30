import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base='src/app/v2/api/faq_categories';
const root=readFileSync(`${base}/route.ts`,'utf8');
const item=readFileSync(`${base}/[id]/route.ts`,'utf8');
const grid=readFileSync(`${base}/server-side/route.ts`,'utf8');
const src=readFileSync('src/lib/localBulk153FaqCategoryWrites.ts','utf8');
test('original 7 route signatures are covered',()=>{
 assert.match(root,/\bGET\b/);assert.match(root,/\bPOST\b/);
 assert.match(grid,/\bGET\b/);
 for(const verb of ['GET','PUT','DELETE'])assert.match(item,new RegExp(`\\b${verb}\\b`));
 const status=readFileSync(`${base}/[id]/status/route.ts`,'utf8');assert.match(status,/\bPATCH\b/);
});
test('existing native reads remain wired',()=>{
 assert.match(root,/getFaqCategories/);assert.match(item,/getFaqCategoryById/);assert.match(grid,/getGrid/);
});
test('all write handlers require QA gate',()=>{
 for(const name of ['createFaqCategory','updateFaqCategory','deleteFaqCategory','patchFaqCategoryStatus']){
  assert.match(src,new RegExp(`export async function ${name}\\(`));
 }
 assert.equal((src.match(/const denied=faqCategoryQaGate\(req\)/g)||[]).length,4);
});
test('QA gate is fail-closed on production and database identity',()=>{
 assert.match(src,/env\.NODE_ENV==='production'/);
 assert.match(src,/dbName!==qaName/);assert.match(src,/timingSafeEqual/);
 assert.match(src,/getConnection\(\)/);assert.match(src,/rollback\(/);
});
test('SQL uses bound variables and correct primary key',()=>{
 assert.match(src,/faqcategory_id/);assert.match(src,/WHERE faqcategory_id=\?/);
 assert.doesNotMatch(src,/\$\{raw\}/);
});
