import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const root='src/app/v2/api/buyers';
const read=p=>readFileSync(p,'utf8');
const main=read(`${root}/route.ts`);
const detail=read(`${root}/[id]/route.ts`);
const helper=read('src/lib/localBulk202BuyersRead.ts');
const compare=read('scripts/compare-bulk202-buyers-readonly.mjs');
const http=read('scripts/check-bulk202-buyers-http.mjs');

test('both GET methods delegate to BULK202 without legacy bridge',()=>{
 assert.match(main,/export async function GET\(req:NextRequest\)\{return bulk202ReadList\(req\);\}/);
 assert.match(detail,/export async function GET\(req:NextRequest,\{params\}:[^\n]+bulk202ReadDetail\(req,\(await params\)\.id\)/);
 assert.doesNotMatch(main+detail,/legacyExpressBridge|fetch\(/);
});
test('existing BULK169 POST PUT DELETE exports are unchanged',()=>{
 assert.match(main,/export async function POST\(req:NextRequest\)\{return bulk169CreateBuyer\(req\);\}/);
 assert.match(detail,/export async function PUT\(req:NextRequest,\{params\}/);
 assert.match(detail,/export async function DELETE\(req:NextRequest,\{params\}/);
});
test('admin guard and local DB required on both read paths',()=>{
 for(const name of ['bulk202ReadList','bulk202ReadDetail']){
  const section=helper.slice(helper.indexOf(`export async function ${name}`));
  assert.match(section,/if\(!isAdmin\(req\)\)return fail\(401/);
  assert.match(section,/localAccountDatabase\(\)/);
 }
 assert.match(helper,/readAdminSession\(req\.cookies\.get\(adminSessionCookie\)/);
});
test('legacy list includes all buyer statuses in stable ascending ID order without silent LIMIT 2000',()=>{
 assert.match(helper,/WHERE u\.is_seller=0 ORDER BY u\.user_id ASC LIMIT \? OFFSET \?/);
 assert.match(helper,/COUNT\(\*\) AS n FROM users WHERE is_seller=0/);
 assert.match(helper,/START TRANSACTION READ ONLY/);
 assert.match(helper,/if\(n>maxRows\)/);
 assert.match(helper,/413,'Buyer list exceeds safe response limit/);
 assert.doesNotMatch(helper,/LIMIT 2000/);
});
test('listing matches legacy computed status, approval, locations, company and membership name',()=>{
 for(const value of ['getStatus','getApproved','country_name','state_name','city_name','company_name','membership_plan_name'])assert.ok(helper.includes(value),value);
 assert.match(helper,/LEFT JOIN membership_plans mp/);
});
test('detail retains separate image filenames, company fields and associated names',()=>{
 for(const value of ['file_name','company_file_name','company_record_id','company_phone','company_email','company_location','coreactivity_name','activity_name','plan_name'])assert.ok(helper.includes(value),value);
 assert.match(helper,/WHERE u\.user_id=\? LIMIT 1/);
 assert.doesNotMatch(helper,/WHERE u\.user_id=\? AND u\.is_seller=0/);
 assert.match(helper,/404,'Buyer not found'/);
});
test('credentials and secrets are not selected or serialized',()=>{
 assert.doesNotMatch(helper,/u\.(password|real_password|remember_token|otp|email_token)\b/);
 assert.doesNotMatch(helper,/SELECT \*/);
 assert.match(helper,/Explicit allowlist/);
});
test('verification scripts are GET-only and never expose bodies or credentials',()=>{
 for(const source of [compare,http]){
  assert.doesNotMatch(source,/method:\s*['"](?:POST|PUT|DELETE|PATCH)/);
  assert.doesNotMatch(source,/\.writeFile|writeFileSync|\.env\.local/);
 }
 assert.match(compare,/--http-safe/);
 assert.match(compare,/BULK202_LEGACY_AUTH/);
 assert.match(compare,/BULK202_NEXT_COOKIE/);
 assert.ok(existsSync('scripts/bulk202-buyers-review.mjs'));
});
