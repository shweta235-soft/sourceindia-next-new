/** BULK198: a single focused source/contract test, read-only; no writes/requests. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const root=process.cwd();
const path=(s)=>join(root,s);
const read=(s)=>readFileSync(path(s),'utf8');
const compact='src/app/v2/api/faqcategories';
const underscore='src/app/v2/api/faq_categories';
const membership='src/app/v2/api/membership_plans/route.ts';
const plural='src/lib/localBulk198MembershipPlural.ts';
const faqHelper='src/lib/localBulk153FaqCategoryWrites.ts';

test('original 516 Express registrations preserved and FAQ dual-mount source matches',()=>{
 const csv=read('migration/phase57-express-endpoints.csv').trim().split(/\r?\n/);
 assert.equal(csv.length,517);
 const original=read('legacy/sourceindia-express/routes/faqCategoryRoutes.js');
 for(const method of ['post','get','put','delete','patch'])assert.match(original,new RegExp('router\\.'+method+'\\('));
});
test('compact FAQ root GET preserved; POST delegates to existing guarded write',()=>{
 const s=read(compact+'/route.ts');
 assert.match(s,/\bexport\s+(?:async\s+function|const)\s+GET\b/);
 assert.match(s,/\bexport\s+async\s+function\s+POST\(/);
 assert.match(s,/\bcreateFaqCategory\(req\)/);
});
test('compact FAQ detail preserves GET and delegates PUT/DELETE without new DB implementation',()=>{
 const s=read(compact+'/[id]/route.ts');
 assert.match(s,/\bexport\s+(?:async\s+function|const)\s+GET\b/);
 assert.match(s,/\bexport\s+async\s+function\s+PUT\(/);
 assert.match(s,/\bexport\s+async\s+function\s+DELETE\(/);
 assert.match(s,/\bupdateFaqCategory\(req,\(await params\)\.id\)/);
 assert.match(s,/\bdeleteFaqCategory\(req,\(await params\)\.id\)/);
});
test('compact FAQ PATCH status reuses original BULK153 validation and QA guard',()=>{
 const s=read(compact+'/[id]/status/route.ts'), h=read(faqHelper);
 assert.match(s,/export async function PATCH\(/);
 assert.match(s,/patchFaqCategoryStatus\(req,\(await params\)\.id\)/);
 assert.match(h,/faqCategoryQaGate\(req\)/);
 assert.match(h,/QA_WRITES_ENABLED/);
 assert.ok(existsSync(path(underscore+'/route.ts')));
 assert.ok(existsSync(path(underscore+'/[id]/route.ts')));
});
test('plural Membership GET is distinct from singular helper: full list, optional bound is_delete, sorted id',()=>{
 const r=read(membership),s=read(plural);
 assert.match(r,/export function GET\(/);
 assert.match(r,/getPluralMembershipPlans\(req\)/);
 assert.match(s,/getAll\('is_delete'\)/);
 assert.match(s,/WHERE is_delete=\?/);
 assert.match(s,/ORDER BY membership_plan_id ASC/);
 assert.match(s,/pool\.execute<RowDataPacket\[\]>/);
 assert.match(s,/membership_plan_id AS id/);
 assert.doesNotMatch(s,/\bgetStatus\s*:/);
 assert.match(s,/if\(!pool\)/);
});
test('all five missing Express method exports exist and no new write business logic is introduced',()=>{
 const rows=[['POST',compact+'/route.ts'],['PUT',compact+'/[id]/route.ts'],['DELETE',compact+'/[id]/route.ts'],['PATCH',compact+'/[id]/status/route.ts'],['GET',membership]];
 for(const [method,filename] of rows){
  const s=read(filename);const m=new RegExp('\\bexport\\s+(?:async\\s+)?(?:function|const)\\s+'+method+'\\b');
  assert.match(s,m,filename);
 }
 for(const f of [compact+'/route.ts',compact+'/[id]/route.ts',compact+'/[id]/status/route.ts']){
  assert.doesNotMatch(read(f),/\b(?:INSERT INTO|UPDATE faqcategories|DELETE FROM faqcategories)\b/i);
 }
});
