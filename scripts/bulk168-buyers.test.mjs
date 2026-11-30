import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const r=(x)=>readFileSync(join(process.cwd(),x),'utf8');
const root='src/app/v2/api/buyers';
const routes=[
 ['','GET'],['count','GET'],['server-side','GET'],['filtered','GET'],['get-buyer-sourcing-interests','GET'],['chart','GET'],['[id]','GET'],
 ['delete-selected','DELETE'],['[id]/status','PATCH'],['[id]/account_status','PATCH'],['[id]/seller_status','PATCH']
];
test('11 original Express method/path registrations exported natively',()=>{
 for(const [suffix,method] of routes){const path=join(root,suffix,'route.ts');assert.ok(existsSync(path),path);assert.match(r(path),new RegExp('export async function '+method+'\\('));}
 assert.equal(routes.length,11);
});
test('read endpoints require signed admin session',()=>{
 const s=r('src/lib/localBulk168Buyers.ts');assert.match(s,/readAdminSession/);assert.match(s,/if\(admin\(req\)===null\)return error\(401/);
});
test('writes blocked without isolated QA flags and trusted same-origin',()=>{
 const s=r('src/lib/localBulk168Buyers.ts');for(const term of ['NODE_ENV','BULK168_BUYER_WRITES_ENABLED','BULK168_QA_DATA_ACK','DB_NAME','DB_HOST','adminFaqSameOrigin','getConnection','beginTransaction','commit','rollback'])assert.ok(s.includes(term),term);
 assert.match(s,/\['localhost','127\.0\.0\.1','::1'\]/);assert.match(s,/admin_id=\? AND status=1/);
});
test('bulk delete is soft-delete and buyer scoped',()=>{
 const s=r('src/lib/localBulk168Buyers.ts');assert.match(s,/UPDATE users SET is_delete=1/);assert.match(s,/AND is_seller=0/);assert.doesNotMatch(s,/DELETE FROM users/i);
});
test('search values bound and sort identifiers allowlisted',()=>{
 const s=r('src/lib/localBulk168Buyers.ts');assert.match(s,/const gridSort:Record<string,string>/);assert.match(s,/LIKE \? ESCAPE/);assert.match(s,/plan\.filterBind/);
});
test('no credentials exposed via static SQL field selections',()=>{
 const s=r('src/lib/localBulk168Buyers.ts');assert.doesNotMatch(s,/u\.(?:password|real_password|remember_token|otp|email_token)(?:[\s,]|$)/m);
});
test('verification scripts issue only GET requests',()=>{
 for(const script of ['scripts/check-bulk168-buyers-http.mjs','scripts/compare-bulk168-buyers.mjs']){
  const s=r(script);assert.doesNotMatch(s,/method\s*:\s*['"`](?:POST|PUT|PATCH|DELETE)/i);
  assert.ok(s.includes('GET'),script);
 }
});
