/** BULK171 generated-source contract and safety assertions. No DB access. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
const file=(name)=>readFileSync(join(process.cwd(),name),'utf8');
const dir='src/app/v2/api/sellers';
const operations=[
 ['seller-categories','GET'],['seller-subcategories','GET'],['seller-subcategories-by-user','GET'],
 ['trends','GET'],['chart','GET'],['seller-message/[user_id]','GET'],
 ['[id]','PUT'],['[id]','DELETE'],['[id]/account_status','PATCH'],['[id]/delete_status','PATCH']
];
test('BULK171 implements 10 original Express method-route operations',()=>{
 assert.equal(operations.length,10);
 for(const [path,method] of operations){
  const f=join(dir,path,'route.ts');assert.ok(existsSync(f),f);
  assert.match(file(f),new RegExp('export async function '+method+'\\('),f);
 }
});
test('Existing BULK170 seller GET preserved in ID route',()=>{
 const contents=file(join(dir,'[id]/route.ts'));
 assert.match(contents,/export async function GET\(/);
 assert.match(contents,/bulk170SellerGet/);
 assert.match(contents,/export async function PUT\(/);
 assert.match(contents,/export async function DELETE\(/);
});
test('GET service enforces admin access, avoids mutation and credential columns',()=>{
 const src=file('src/lib/localBulk171Sellers.ts');
 assert.match(src,/if\(sellerAdmin\(req\)===null\)return sellerError\(401/);
 for(const key of ['seller-categories','seller-subcategories','seller-subcategories-by-user','seller-message','trends','chart']) assert.ok(src.includes(key),key);
 assert.doesNotMatch(src,/SELECT\s+\*/i);
 for(const secret of ['u.password','u.real_password','u.remember_token','u.otp','u.email_token'])assert.ok(!src.includes(secret),secret);
});
test('QA writes deny production and require admin, same origin, and isolated DB',()=>{
 const src=file('src/lib/localBulk171Sellers.ts');
 for(const term of ['sellerAdmin','adminFaqSameOrigin','sellerQAEnabled','admins','beginTransaction','rollback','commit','is_seller=1','FOR UPDATE','BULK171_SELLER_WRITES_ENABLED','BULK171_QA_DATA_ACK'])assert.ok(src.includes(term),term);
 const gate=file('src/lib/localBulk170Sellers.ts');
 for(const term of ['NODE_ENV','DB_HOST','DB_NAME','BULK170_SELLER_WRITES_ENABLED','BULK170_QA_DATA_ACK'])assert.ok(gate.includes(term),term);
});
test('Approval/rejection and delete-status semantics match original fields',()=>{
 const src=file('src/lib/localBulk171Sellers.ts');
 for(const term of ['is_approve=?','is_new=CASE','approve_date=CASE','is_delete=?','Account status updated','Seller is removed'])assert.ok(src.includes(term),term);
 assert.ok(src.includes('notificationDelivery'));
});
test('Hard delete and multipart upload fail closed',()=>{
 const src=file('src/lib/localBulk171Sellers.ts');
 assert.match(src,/Hard delete with linked company/);
 assert.match(src,/Multipart seller update requires verified QA-only file replacement/);
 assert.doesNotMatch(src,/DELETE FROM users/i);
 assert.doesNotMatch(src,/unlinkSync|fs\.unlink/i);
});
test('Category associations are validated and updated inside a transaction',()=>{
 const src=file('src/lib/localBulk171Sellers.ts');
 for(const term of ['seller_categories','sub_categories','Unknown selected subcategory','DELETE FROM seller_categories','INSERT INTO seller_categories','randomUUID()'])assert.ok(src.includes(term),term);
});
test('Safe HTTP and parity scripts use GET only',()=>{
 for(const f of ['scripts/check-bulk171-sellers-http.mjs','scripts/compare-bulk171-sellers.mjs']){
  const src=file(f);assert.match(src,/method:\s*'GET'/);assert.doesNotMatch(src,/method\s*:\s*['"`](?:POST|PUT|PATCH|DELETE)/i);
 }
});
test('Routes use literal segment filenames; no duplicate BULK170 module overwrite',()=>{
 const src=file('src/lib/localBulk171Sellers.ts');assert.match(src,/localBulk170Sellers/);
 assert.ok(existsSync(join(dir,'seller-message/[user_id]/route.ts')));
});
