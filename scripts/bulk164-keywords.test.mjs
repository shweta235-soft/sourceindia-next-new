import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const load=p=>readFileSync(p,'utf8');
const dir='src/app/v2/api/keywords/';
const source=load('src/lib/localBulk164Keywords.ts');
test('six original route-method signatures exist',()=>{
 const items=[['import/route.ts',['POST']],['by-selected-category-subcategory-itemcategory/route.ts',['POST']],['[id]/route.ts',['GET','PUT','DELETE']],['[id]/status/route.ts',['PATCH']]];
 let n=0;for(const[p,methods]of items){assert.ok(existsSync(dir+p),p);const text=load(dir+p);for(const m of methods){assert.match(text,new RegExp('export async function '+m+'\\b'));n++;}}assert.equal(n,6);
});
test('original BULK163 routes unchanged and available',()=>{assert.ok(existsSync('src/lib/localBulk163Keywords.ts'));assert.ok(existsSync(dir+'all/route.ts'));assert.ok(existsSync(dir+'server-side/route.ts'));});
test('QA writes use old fail-closed gate and verify DB identity',()=>{assert.match(source,/import \{writeGate\}/);assert.match(source,/SOURCEINDIA_KEYWORDS_QA_DB_NAME/);assert.match(source,/SELECT DATABASE\(\) AS db/);assert.match(source,/beginTransaction/);assert.match(source,/rollback/);});
test('GET detail avoids hidden database writes',()=>{
 const getter=source.slice(source.indexOf('export async function getKeywordDetail'),source.indexOf('function selection'));
 assert.match(getter,/Original Express GET would modify/);assert.match(getter,/501/);
 assert.doesNotMatch(getter,/\bINSERT\b|\bUPDATE\b|\bDELETE\b/);
});
test('legacy status route targets item_subcategory rather than product_keywords',()=>{const s=source.slice(source.indexOf('export async function updateSubcategoryStatus'));assert.match(s,/UPDATE item_subcategory SET status/);assert.match(s,/item_subcategory_id=\?/);});
test('all SQL values use placeholders; CSV filters bounded',()=>{assert.match(source,/placeholders\(categories\)/);assert.match(source,/v.length>40/);assert.match(source,/product_keyword_id=\?/);assert.match(source,/keyword_id=\? OR item_subcategory_id=\?/);});
test('HTTP and parity scripts use only GET and exclude mutating legacy /all, valid /:id',()=>{
 for(const p of ['scripts/check-bulk164-keywords-http.mjs','scripts/compare-bulk164-keywords.mjs']){
  const content=load(p);assert.match(content,/method:'GET'/);assert.doesNotMatch(content,/method:\s*['"](?:POST|PUT|PATCH|DELETE)/);assert.doesNotMatch(content,/\/v2\/api\/keywords\/all['"]/);
 }
});
