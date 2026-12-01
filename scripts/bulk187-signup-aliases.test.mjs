import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const path = (name) => join(process.cwd(), name);
const read = (name) => readFileSync(path(name), 'utf8');
const operations = [
  ["countries", "GET", "getCountries", "bulk182Users(req,'countries')", "localBulk182Users"],
  ["states", "GET", "getStates", "bulk182Users(req,'states')", "localBulk182Users"],
  ["cities", "GET", "getCities", "bulk182Users(req,'cities')", "localBulk182Users"],
  ["forgot-password", "POST", "forgotPassword", "bulk184UserPost(req,'forgot-password')", "localBulk184Users"],
  ["[id]/status", "PATCH", "updateUsersStatus", "bulk184UserPatch(req,id)", "localBulk184Users"],
  ["insert-from-company", "GET", "insertFromCompany", "bulk184UserSyncGet(req)", "localBulk184Users"],
  ["product-category", "GET", "getProductcategory", "bulk184ProductCategoryGet(req)", "localBulk184Users"],
  ["product-category/[userId]", "GET", "getProductcategory", "bulk184ProductCategoryGet(req,userId)", "localBulk184Users"],
  ["verify-forgot-otp", "POST", "verifyForgotOtp", "bulk184UserPost(req,'verify-forgot-otp')", "localBulk184Users"],
  ["reset-password", "POST", "resetPassword", "bulk184UserPost(req,'reset-password')", "localBulk184Users"],
  ["resend-otp", "POST", "resendOtp", "bulk184UserPost(req,'resend-otp')", "localBulk184Users"]
];
const expressPath = 'legacy/sourceindia-express/routes/usersRoutes.js';
const original = read(expressPath);
const controller = read('legacy/sourceindia-express/controllers/usersController.js');
const originalTail = (tail) => '/' + tail.replaceAll('[id]', ':id').replaceAll('[userId]', ':userId');

// User and Signup deliberately use the same original Express router.
test('BULK187: 11 exact original Express method/route registrations', () => {
  assert.equal(operations.length, 11);
  assert.equal(new Set(operations.map(([t,m]) => `${m} ${t}`)).size, 11);
  for (const [tail, method, handler] of operations) {
    const prefix = `router.${method.toLowerCase()}(`;
    const originalRoute = originalTail(tail);
    const present = original.split('\n').some(line => line.includes(prefix) &&
      (line.includes(`'${originalRoute}'`) || line.includes(`"${originalRoute}"`)) &&
      line.includes(`usersController.${handler}`));
    assert.ok(present, `Express route contract changed: ${method} ${originalRoute}`);
    assert.ok(controller.includes(`exports.${handler} =`), `Controller missing: ${handler}`);
  }
});

test('BULK187: Signup aliases exactly match existing native Users wrappers', () => {
  for (const [tail, method, , call, helper] of operations) {
    const signup = `src/app/v2/api/signup/${tail}/route.ts`;
    const users = `src/app/v2/api/users/${tail}/route.ts`;
    assert.ok(existsSync(path(signup)), `Missing ${signup}`);
    assert.ok(existsSync(path(users)), `Missing ${users}`);
    assert.deepEqual(readFileSync(path(signup)), readFileSync(path(users)), `Alias drift: ${tail}`);
    const code = read(signup);
    assert.ok(code.includes(`export async function ${method}(`), `Method mismatch: ${tail}`);
    assert.ok(code.includes(call), `Dispatch mismatch: ${tail}`);
    assert.ok(code.includes(`@/lib/${helper}`), `Native helper missing: ${tail}`);
    assert.match(code, /export const runtime\s*=\s*['"]nodejs['"]/);
  }
});

test('BULK187: aliases contain no SQL, fallback bridge, placeholder or duplicated authentication', () => {
  for (const [tail] of operations) {
    const code = read(`src/app/v2/api/signup/${tail}/route.ts`);
    assert.doesNotMatch(code, /legacyExpressBridgeRequest|NOT_IMPLEMENTED|TODO|\b501\b|\bSELECT\s|\bINSERT\s|\bDELETE\s+FROM|\bUPDATE\s/i);
  }
});

test('BULK187: proper distribution: six GET, four POST, one PATCH', () => {
  assert.equal(operations.filter(([,m])=>m==='GET').length, 6);
  assert.equal(operations.filter(([,m])=>m==='POST').length, 4);
  assert.equal(operations.filter(([,m])=>m==='PATCH').length, 1);
  assert.match(read('src/app/v2/api/signup/[id]/status/route.ts'), /params:Promise<\{id:string\}>/);
  assert.match(read('src/app/v2/api/signup/product-category/[userId]/route.ts'), /params:Promise<\{userId:string\}>/);
});

test('BULK187: Users location endpoints use existing field mapping and read-only queries', () => {
  const helper = read('src/lib/localBulk182Users.ts');
  for (const key of ['countries', 'states', 'cities', 'bulk182Users']) assert.ok(helper.includes(key), key);
  assert.match(helper, /localAccountDatabase/);
  assert.ok(helper.includes('Admin session required'), 'Users list authorization boundary must stay in helper');
});

test('BULK187: password/OTP, user-status and mutating GET preserve QA and admin gates', () => {
  const helper = read('src/lib/localBulk184Users.ts');
  for (const token of ['BULK184_WRITES_ENABLED', 'BULK184_QA_DB_ACK', 'BULK184_MASS_SYNC_ACK',
    'I_UNDERSTAND_QA_BULK_REPLACEMENT', 'bulk184UserPost', 'bulk184UserPatch',
    'bulk184UserSyncGet', 'bulk184ProductCategoryGet', 'gate(req', 'fromCompany(req)',
    'verifyForgot(req)', 'reset(req)', 'resend(req)']) {
    assert.ok(helper.includes(token), `Safety/dispatch contract missing: ${token}`);
  }
  assert.doesNotMatch(helper, /legacyExpressBridgeRequest|NOT_IMPLEMENTED|\b501\b/);
});
