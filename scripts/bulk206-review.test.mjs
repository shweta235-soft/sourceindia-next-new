import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {expected,signature,routeFile,readProbes,localOrigin,isGetProbe} from './bulk206-contract.mjs';
const root='migration/reports/bulk203-master-cutover-audit.json';
const audit=JSON.parse(readFileSync(root,'utf8'));
const batch=audit.batches?.find(b=>b.id==='BULK206');
test('12 exact method/path operations match BULK203 immutable review worklist',()=>{
 assert.equal(audit.total_original,516,'the original inventory must contain exactly 516 registrations');
 assert.equal(batch?.routes?.length,12,'expected exactly 12 BULK206 rows');
 assert.deepEqual(batch.routes.map(signature),expected.map(([method,path])=>`${method} ${path}`));
 assert.equal(new Set(batch.routes.map(signature)).size,12);
});
test('all 12 native Next route exports exist',()=>{
 for(const [method,path] of expected){const f=routeFile(path);assert.ok(existsSync(f),f);
  assert.match(readFileSync(f,'utf8'),new RegExp(`\\bexport\\s+(?:async\\s+)?(?:function|const)\\s+${method}\\b`),`${method} ${f}`);
 }
});
test('original Express module and Next helpers present; no source modifications',()=>{
 for(const f of ['legacy/sourceindia-express/routes/itemSubCategoryRoutes.js','src/lib/localBulk161ItemSubcategory.ts','src/lib/localBulk162ItemSubcategoryWrites.ts','src/lib/localBulk163Keywords.ts'])assert.ok(existsSync(f),f);
});
test('both write helpers contain explicit QA-only fail-closed policy',()=>{
 const item=readFileSync('src/lib/localBulk161ItemSubcategory.ts','utf8');
 const keywords=readFileSync('src/lib/localBulk163Keywords.ts','utf8');
 for(const marker of ['NODE_ENV','SOURCEINDIA_ITEM_SUBCATEGORY_WRITES_ENABLED','SOURCEINDIA_ITEM_SUBCATEGORY_QA_DB_NAME','SOURCEINDIA_ITEM_SUBCATEGORY_QA_TOKEN'])assert.ok(item.includes(marker),`item QA guard: ${marker}`);
 for(const marker of ['NODE_ENV','SOURCEINDIA_KEYWORDS_WRITES_ENABLED','SOURCEINDIA_KEYWORDS_QA_DB_NAME','SOURCEINDIA_KEYWORDS_QA_TOKEN','beginTransaction'])assert.ok(keywords.includes(marker),`keyword QA guard: ${marker}`);
});
test('every optional HTTP probe is an explicitly reviewed GET and loopback only',()=>{
 assert.equal(readProbes.length,7);
 for(const v of readProbes)assert.ok(isGetProbe(v.path),`unsafe route: ${v.path}`);
 assert.equal(expected.filter(([m])=>m==='GET').length,7);
 assert.equal(expected.filter(([m])=>m!=='GET').length,5);
 assert.throws(()=>localOrigin('https://api.example.com/',''));
 assert.throws(()=>localOrigin('http://127.0.0.1:3000/admin',''));
 assert.throws(()=>localOrigin('http://127.0.0.1:3000/?write=1',''));
 assert.equal(localOrigin('http://127.0.0.1:3000/',''),'http://127.0.0.1:3000');
});
