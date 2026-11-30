import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
const root='src/app/v2/api/sellers';const read=(x)=>readFileSync(join(process.cwd(),x),'utf8');
const routes=[['','GET'],['','POST'],['count','GET'],['server-side','GET'],['filtered','GET'],['designations','GET'],['nature_business','GET'],['with-messages','GET'],['[id]','GET'],['delete-selected','DELETE'],['[id]/status','PATCH']];
test('11 Express route method operations installed as native Next.js exports',()=>{
 assert.equal(routes.length,11);
 for(const [folder,method] of routes){const path=join(root,folder,'route.ts');assert.ok(existsSync(path),path);assert.match(read(path),new RegExp('export async function '+method+'\\('),path);}
});
test('Admin session and signed authentication gate on all GET and writes',()=>{
 for(const src of ['src/lib/localBulk170Sellers.ts','src/lib/localBulk170SellerCreate.ts']){assert.match(read(src),/readAdminSession/);assert.match(read(src),/adminSessionCookie/);}
 assert.match(read('src/lib/localBulk170Sellers.ts'),/if\(sellerAdmin\(req\)===null\)return sellerError\(401/);
});
test('Write gates include production deny, QA database tag, local host, same-origin and active admin',()=>{
 for(const src of ['src/lib/localBulk170Sellers.ts','src/lib/localBulk170SellerCreate.ts']){
  const s=read(src);for(const token of ['NODE_ENV','DB_HOST','DB_NAME','localhost','BULK170_SELLER_WRITES_ENABLED','BULK170_QA_DATA_ACK','adminFaqSameOrigin','beginTransaction','rollback','commit','admins'])assert.ok(s.includes(token),src+':'+token);
 }
});
test('Bulk delete is seller-scoped soft delete and status is seller-scoped update',()=>{
 const s=read('src/lib/localBulk170Sellers.ts');assert.match(s,/UPDATE users SET is_delete=1/);assert.match(s,/WHERE is_seller=1/);assert.match(s,/UPDATE users SET status=\?/);assert.doesNotMatch(s,/DELETE FROM users/i);
});
test('Public GET projections do not expose stored credentials',()=>{
 const s=read('src/lib/localBulk170Sellers.ts');for(const term of ['u.password','u.real_password','u.remember_token','u.otp','u.email_token'])assert.ok(!s.includes(term),term);
});
test('Bound parameter search and allowlisted sort columns',()=>{
 const s=read('src/lib/localBulk170Sellers.ts');assert.match(s,/const sortColumns:Record<string,string>/);assert.match(s,/filterBind/);assert.match(s,/ESCAPE '!'/);assert.match(s,/allowedParams/);
});
test('Seller creation uses bcrypt and insert transaction with QA-only uploads cleanup',()=>{
 const s=read('src/lib/localBulk170SellerCreate.ts');for(const term of ['bcrypt.hash','randomUUID','seller_categories','company_info','upload_images','fs.unlink','I_ACCEPT_QA_WRITES'])assert.ok(s.includes(term),term);
});
test('Verification scripts only send read-only GET requests',()=>{
 for(const file of ['scripts/check-bulk170-sellers-http.mjs','scripts/compare-bulk170-sellers.mjs']){const s=read(file);assert.doesNotMatch(s,/method\s*:\s*['"`](?:POST|DELETE|PATCH|PUT)/i);assert.ok(s.includes('GET'));}
});
