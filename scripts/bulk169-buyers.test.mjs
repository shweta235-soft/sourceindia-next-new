import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const get=(x)=>readFileSync(join(process.cwd(),x),'utf8');
const root='src/app/v2/api/buyers';
const service='src/lib/localBulk169BuyersWrites.ts';
const s=get(service);
test('BULK169 4 route methods, BULK168 GET preserved',()=>{
 const main=get(`${root}/route.ts`),detail=get(`${root}/[id]/route.ts`),status=get(`${root}/[id]/delete_status/route.ts`);
 assert.match(main,/export async function GET\(/);
 assert.match(main,/export async function POST\(/);
 assert.match(detail,/export async function GET\(/);
 assert.match(detail,/export async function PUT\(/);
 assert.match(detail,/export async function DELETE\(/);
 assert.match(status,/export async function PATCH\(/);
 assert.match(s,/bulk169CreateBuyer/);
 assert.match(s,/bulk169UpdateBuyer/);
 assert.match(s,/bulk169DeleteBuyer/);
 assert.match(s,/bulk169BuyerDeleteStatus/);
});
test('explicit isolated QA gate, admin and same origin',()=>{
 for(const term of ['NODE_ENV','DB_HOST','DB_NAME','BULK169_BUYER_WRITES_ENABLED','BULK169_QA_DATA_ACK','BULK169_QA_UPLOAD_ROOT','adminFaqSameOrigin','readAdminSession','safeAdmin','getConnection','beginTransaction','rollback','commit'])assert.ok(s.includes(term),term);
 assert.match(s,/\['localhost','127\.0\.0\.1','::1'\]/);
 assert.match(s,/SELECT admin_id FROM admins WHERE admin_id=\? AND status=1/);
});
test('password hashed and private columns never returned',()=>{
 assert.match(s,/bcrypt\.hash\(String\(data\.password\),10\)/);
 assert.match(s,/real_password','remember_token/);
 assert.doesNotMatch(s,/SELECT \*/i);
 assert.match(s,/const readOnlyBuyer=/);
 assert.doesNotMatch(s,/return respond\([^\n]*password/);
});
test('create uses required images, UUIDs, validated MIME and isolated file paths',()=>{
 for(const term of ['company_file','file','maxImage','image/png','image/jpeg','image/webp','randomUUID','mode:0o600',"flag:'wx'",'insertId','writeFile','unlink'])assert.ok(s.includes(term),term);
 assert.match(s,/if\(!body\.images\.file\|\|!body\.images\.company_file\)/);
 assert.match(s,/if\(!committed\)/);
});
test('update only allowlisted columns and supports company info',()=>{
 assert.match(s,/userFields\.includes\(x\)/);
 assert.match(s,/Object\.entries\(companyFields\)/);
 assert.match(s,/UPDATE company_info SET/);
 // BULK201 added guarded replacement. Reject invalid images and missing storage.
 assert.match(s,/const image=await validImage\(incoming\);\s*if\(!image\)return fail\(415/);
 assert.match(s,/if\(Object\.keys\(replacements\)\.length&&!storage\)return fail\(403/);
 assert.match(s,/await bulk201ReplaceImages\(conn,buyerId/);
 assert.doesNotMatch(s,/DELETE FROM upload_images/i);
});
test('hard delete refuses images/company/dependencies, delete status bound',()=>{
 assert.match(s,/if\(Number\(buyer\.file_id\)>0\|\|Number\(buyer\.company_file_id\)>0\|\|Number\(buyer\.company_id\)>0\)/);
 assert.match(s,/buyer_sourcing_interests WHERE user_id=\?/);
 assert.match(s,/DELETE FROM users WHERE user_id=\? AND is_seller=0/);
 assert.match(s,/UPDATE users SET is_delete=\?,updated_at=NOW\(\) WHERE user_id=\? AND is_seller=0/);
});
test('verification scripts only use GET and never send mutations',()=>{
 for(const p of ['scripts/check-bulk169-buyers-http.mjs','scripts/compare-bulk169-buyers.mjs']){
  assert.ok(existsSync(p));const src=get(p);
  assert.match(src,/method:'GET'/);
  assert.doesNotMatch(src,/method\s*:\s*['"`](POST|PUT|PATCH|DELETE)/);
 }
});
