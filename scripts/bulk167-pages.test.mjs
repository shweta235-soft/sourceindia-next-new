import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('native GET preserved and PUT added',()=>{const x=read('src/app/v2/api/pages/[id]/route.ts');assert.match(x,/export async function GET/);assert.match(x,/export async function PUT/);assert.match(x,/bulk167UpdatePage/);});
test('original schema and response fields',()=>{const s=read('src/lib/localBulk167PagesWrite.ts');assert.match(s,/page_id AS id/);assert.match(s,/Pages updated/);assert.match(s,/Pages not found/);assert.match(s,/UPDATE pages SET title=\?,description=\?,updated_at=NOW\(\) WHERE page_id=\?/);});
test('QA gate, admin and same origin protections',()=>{const s=read('src/lib/localBulk167PagesWrite.ts');for(const part of ['NODE_ENV','production','BULK167_PAGES_WRITES_ENABLED','DB_HOST','DB_NAME','authorizedAdminFaq','adminFaqSameOrigin'])assert.ok(s.includes(part),part);});
test('transaction and bounded JSON',()=>{const s=read('src/lib/localBulk167PagesWrite.ts');for(const part of ['beginTransaction','FOR UPDATE','rollback','commit','1048576','255'])assert.ok(s.includes(part));});
test('comparison and HTTP probes are GET only',()=>{for(const name of ['check-bulk167-pages-http.mjs','compare-bulk167-pages.mjs']){const s=read('scripts/'+name);assert.doesNotMatch(s,/method\s*:\s*['"`](POST|PUT|PATCH|DELETE)/i);}});
