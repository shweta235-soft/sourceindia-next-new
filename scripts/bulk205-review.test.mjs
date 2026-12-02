import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {expected,key,routeFile,probes,localBase} from './bulk205-contract.mjs';
const audit=JSON.parse(readFileSync('migration/reports/bulk203-master-cutover-audit.json','utf8'));
test('BULK205 has 12 exact audit operations',()=>{
 const batch=audit.batches.find(x=>x.id==='BULK205');
 assert.equal(batch?.routes.length,12);
 assert.deepEqual(batch.routes.map(key),expected.map(([m,p])=>`${m} ${p}`));
});
test('all BULK205 native files export their method',()=>{
 for(const [method,path] of expected){
  const file=routeFile(path);assert.ok(existsSync(file),file);
  const source=readFileSync(file,'utf8');
  assert.match(source,new RegExp(`\\bexport\\s+(?:(?:async)\\s+)?(?:function|const|\\{)\\s*${method}\\b`),`${method} ${file}`);
 }
});
test('original Express sources and native helpers preserved',()=>{
 for(const f of ['legacy/sourceindia-express/routes/categoriesRoutes.js','legacy/sourceindia-express/routes/itemSubCategoryRoutes.js','src/lib/localBulk175Categories.ts','src/lib/localBulk161ItemSubcategory.ts','src/lib/localBulk162ItemSubcategoryWrites.ts'])assert.ok(existsSync(f),f);
});
test('safe smoke compares only known GET paths',()=>{
 for(const [label,p] of probes){assert.ok(label&&p.startsWith('/v2/api/'));assert.ok(!p.includes('send')&&!p.includes('delete'));assert.ok(expected.some(([m,r])=>m==='GET'&&p.startsWith(r.replace(':id',''))));}
});
test('remote origins are blocked',()=>{
 for(const url of ['https://api.sourceindia.in/','http://example.org/','file:///tmp','http://127.0.0.1:3000/path'])assert.throws(()=>localBase(url,'http://127.0.0.1:3000/'));
 assert.equal(localBase('http://127.0.0.1:3000/',''), 'http://127.0.0.1:3000');
});
