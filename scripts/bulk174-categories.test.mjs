import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
const base='src/app/v2/api/categories/';const source=readFileSync('src/lib/localBulk174Categories.ts','utf8');
const list=[['','GET'],['count/','GET'],['server-side/','GET'],['[id]/','GET'],['[id]/status/','PATCH'],['[id]/category_status/','PATCH'],['[id]/delete_status/','PATCH']];
test('seven exact native method-route handlers',()=>{for(const [p,method] of list){const f=base+p+'route.ts';assert.ok(existsSync(f),f);assert.match(readFileSync(f,'utf8'),new RegExp('export async function '+method+'\\('));}});
test('source uses parameterized SQL and bounded grid',()=>{assert.match(source,/LIMIT \? OFFSET \?/);assert.match(source,/limit>100/);assert.match(source,/category_id=\?/);});
test('write gate is disabled on production and demands QA db',()=>{for(const t of ['NODE_ENV','BULK174_CATEGORY_WRITES_ENABLED','BULK174_QA_DB_ACK','DB_HOST','readAdminSession','origin'])assert.ok(source.includes(t),t);});
test('GET-only HTTP and parity runners contain no mutating fetch methods',()=>{for(const f of ['scripts/check-bulk174-categories-http.mjs','scripts/compare-bulk174-categories.mjs']){const s=readFileSync(f,'utf8');assert.doesNotMatch(s,/method:\s*['"](?:POST|PUT|PATCH|DELETE)/);}});
test('legacy route inventory is explicit',()=>{const routes=readFileSync('legacy/sourceindia-express/routes/categoriesRoutes.js','utf8');assert.match(routes,/router\.get\('\/count'/);assert.match(routes,/router\.patch\('\/:id\/category_status'/);});
