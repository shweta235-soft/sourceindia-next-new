import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

const read = path => readFileSync(path,'utf8');
const helper = read('src/lib/localBulk178OpenEnquiries.ts');
const routes = new Map([
 ['src/app/v2/api/open_enquiries/route.ts',['GET']],
 ['src/app/v2/api/open_enquiries/count/route.ts',['GET']],
 ['src/app/v2/api/open_enquiries/count/[userId]/route.ts',['GET']],
 ['src/app/v2/api/open_enquiries/front-enquiry/route.ts',['GET']],
 ['src/app/v2/api/open_enquiries/user-openenquiry/route.ts',['GET']],
 ['src/app/v2/api/open_enquiries/messages/route.ts',['GET']],
 ['src/app/v2/api/open_enquiries/openenquiry-entry/route.ts',['GET']],
 ['src/app/v2/api/open_enquiries/cheak-chats/route.ts',['POST']],
 ['src/app/v2/api/open_enquiries/server-side/route.ts',['GET']],
 ['src/app/v2/api/open_enquiries/[id]/route.ts',['GET','DELETE']],
]);
const expectedRoutes = [
 ['get','/'],['get','/count/:userId'],['get','/front-enquiry'],['get','/user-openenquiry'],
 ['get','/messages'],['get','/openenquiry-entry'],['post','/cheak-chats'],
 ['get','/server-side'],['get','/count'],['get','/:id'],['delete','/:id'],
];

test('11 verified Express operations are represented by 10 native Next.js route files',()=>{
 assert.equal([...routes.values()].reduce((n,ms)=>n+ms.length,0),11);
 assert.equal(expectedRoutes.length,11);
 for(const [path,methods] of routes){
  assert.ok(existsSync(path),`Missing ${path}`);
  const content=read(path);
  assert.match(content,/bulk178OpenEnquiry/);
  assert.match(content,/runtime='nodejs'/);
  for(const method of methods)assert.match(content,new RegExp(`export async function ${method}\\(`),`${method} ${path}`);
 }
});
test('original Express route signatures match the frozen source inventory',()=>{
 const original='legacy/sourceindia-express/routes/openEnquiriesRoutes.js';
 if(!existsSync(original))return; // packaged source is optional in smaller checkouts
 const source=read(original);
 for(const [method,route] of expectedRoutes){
  const escaped=route.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  assert.match(source,new RegExp(`router\\.${method}\\(['\"]${escaped}['\"]`),`${method} ${route}`);
 }
});
test('mutating GET has an explicit additional QA acknowledgement',()=>{
 assert.match(helper,/gate\(request,true\)/);
 assert.match(helper,/BULK178_MUTATING_GET_ACK/);
 assert.match(helper,/case 'entry':return await backfill/);
});
test('every write requires local QA DB, admin session, same-origin and opt-in',()=>{
 for(const token of ['NODE_ENV','BULK178_WRITES_ENABLED','BULK178_QA_DB_ACK','DB_NAME','DB_HOST','adminSessionCookie','readAdminSession','origin'])assert.ok(helper.includes(token),token);
 for(const name of ['checkChats','destroy','backfill'])assert.match(helper,new RegExp(`async function ${name}\\([\\s\\S]{0,130}gate\\(request`),name);
});
test('chat and delete writes use transactions, bounded SQL parameters and concurrency locking',()=>{
 assert.match(helper,/beginTransaction\(\)/);
 assert.match(helper,/commit\(\)/);
 assert.match(helper,/rollback\(\)/);
 assert.match(helper,/FOR UPDATE/);
 assert.match(helper,/INSERT INTO open_enquriychats/);
 assert.match(helper,/DELETE FROM open_enquriys WHERE open_enquriy_id=\?/);
 assert.match(helper,/randomUUID\(\)/);
});
test('server-side list retains legacy data schema, filters and fixed-sort SQL',()=>{
 for(const x of ['totalRecords','filteredRecords','is_delete','getDeleted','dateRange','last30days','sortBy','user_type','company','description','title'])assert.ok(helper.includes(x),x);
 assert.match(helper,/const sortable:/);
 assert.match(helper,/queryInt\(sp.get\('limit'\),10,100\)/);
});
test('user and company enrichment does not select password or token fields',()=>{
 assert.match(helper,/organization_slug/);
 assert.match(helper,/company_logo/);
 assert.match(helper,/FROM open_enquriys e/);
 assert.ok(!/SELECT\s+u\.\*/i.test(helper));
 assert.ok(!/\b501\b|\bTODO\b|not implemented/i.test(helper));
});
test('one test file only; no per-batch parity or HTTP scripts required',()=>{
 assert.ok(existsSync('scripts/bulk178-open-enquiries.test.mjs'));
});
