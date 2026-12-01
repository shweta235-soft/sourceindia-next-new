import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const root=process.cwd();
const read=x=>readFileSync(join(root,x),'utf8');
const helper=read('src/lib/localBulk196AdminAuth.ts');
const audit=read('scripts/bulk196-inventory.mjs');
const routes=[
 ['src/app/v2/api/admin/login/route.ts','bulk196AdminLogin'],
 ['src/app/v2/api/admin/change-password/route.ts','bulk196AdminChangePassword'],
];
test('original 516 Express entries are the required input, no duplicate path counts',()=>{
 const csv=read('migration/phase57-express-endpoints.csv');
 assert.equal(csv.trim().split(/\r?\n/).length,517);
 for(const r of ['/v2/api/admin/login','/v2/api/admin/change-password'])assert.ok(csv.includes('POST,'+r+','),r);
});
test('two POST routes are local native wrappers, not legacy compatibility bridge',()=>{
 for(const [file,fn] of routes){const s=read(file);assert.match(s,/export async function POST\(/);assert.ok(s.includes(fn));assert.doesNotMatch(s,/legacyExpressBridge|NEXT_PUBLIC_API_BASE_URL|\b501\b/);}
});
test('admin credentials are verified against original admins primary key and bcrypt',()=>{
 assert.match(helper,/FROM admins WHERE email=\?/);assert.match(helper,/admin_id AS id/);
 assert.match(helper,/compare\(password,normalize\(admin\.password\)\)/);
 assert.match(helper,/JWT_SECRET/);
 assert.doesNotMatch(helper,/your_jwt_secret|\.env\.local|console\.log\(password/);
});
test('JWT is HMAC verified and expires with strict issuer',()=>{
 assert.match(helper,/timingSafeEqual/);assert.match(helper,/HS256/);
 assert.match(helper,/sourceindia-next-native/);assert.match(helper,/exp:now\+3600/);
});
test('password mutation only within locally isolated QA database and transaction',()=>{
 assert.match(helper,/BULK196_QA_ADMIN_WRITES/);
 assert.match(helper,/NODE_ENV==='production'/);assert.match(helper,/DB_HOST/);
 assert.match(helper,/same|Origin|validOrigin/);
 assert.match(helper,/beginTransaction/);assert.match(helper,/FOR UPDATE/);assert.match(helper,/commit\(\)/);
 assert.match(helper,/UPDATE admins SET password=\?/);
 assert.match(helper,/hash\(newPassword,10\)/);
});
test('audit scans both API trees, full inventory and bridge exclusion',()=>{
 for(const value of ['src/app/v2/api','src/app/api','src/app/admin/api','next.config','src/proxy.ts','src/middleware.ts','scripts/full-api-worklist.mjs','scripts/api-migration-inventory.mjs']){
  assert.ok(audit.includes(value),value);
 }
 assert.match(audit,/legacyExpressBridgeRequest/);assert.match(audit,/516/);
 assert.match(audit,/This is an exact static METHOD\/PATH census/);
});
