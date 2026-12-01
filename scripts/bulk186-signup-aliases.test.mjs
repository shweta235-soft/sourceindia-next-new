import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const base = process.cwd();
const path = (p) => join(base, p);
const read = (p) => readFileSync(path(p), 'utf8');
const operations = [
  ["send-otp", "POST", "sendOtp", "bulk183UsersPost(req,'send-otp')"],
  ["verify-otp", "POST", "verifyOtp", "bulk183UsersPost(req,'verify-otp')"],
  ["login", "POST", "login", "bulk183UsersPost(req,'login')"],
  ["send-login-otp", "POST", "sendLoginotp", "bulk183UsersPost(req,'send-login-otp')"],
  ["verify-login-otp", "POST", "verifyLoginotp", "bulk183UsersPost(req,'verify-login-otp')"],
  ["register", "POST", "register", "bulk183UsersPost(req,'register')"],
  ["change-password", "POST", "changePassword", "bulk183UsersPost(req,'change-password')"],
  ["impersonate-login", "POST", "impersonateLogin", "bulk183UsersPost(req,'impersonate-login')"],
  ["profile", "GET", "getProfile", "bulk183ProfileGet(req)"],
  ["update-profile", "POST", "updateProfile", "bulk183ProfilePost(req)"]
];

const original = read('legacy/sourceindia-express/routes/usersRoutes.js');
const controller = read('legacy/sourceindia-express/controllers/usersController.js');

test('BULK186: exact 10 signup method-route registrations share Express usersRoutes.js', () => {
  assert.equal(operations.length, 10);
  for (const [tail, method, handler] of operations) {
    assert.match(original, new RegExp(`router\\.${method.toLowerCase()}\\(\\s*['"]/${tail}['"]`), tail);
    assert.ok(controller.includes(`exports.${handler} =`), `Original handler missing: ${handler}`);
  }
});

test('BULK186: every Signup route is an exact byte-for-byte alias of native Users wrapper', () => {
  for (const [tail, method, , call] of operations) {
    const alias = `src/app/v2/api/signup/${tail}/route.ts`;
    const user = `src/app/v2/api/users/${tail}/route.ts`;
    assert.ok(existsSync(path(alias)), alias);
    assert.ok(existsSync(path(user)), user);
    assert.deepEqual(readFileSync(path(alias)), readFileSync(path(user)), `Alias drift: ${tail}`);
    assert.match(read(alias), new RegExp(`export async function ${method}\\s*\\(`), alias);
    assert.ok(read(alias).includes(call), `Wrong dispatch in ${alias}`);
    assert.match(read(alias), /export const runtime\s*=\s*['"]nodejs['"]/);
  }
});

test('BULK186: use existing native helpers, never legacy bridge or duplicated SQL', () => {
  for (const [tail] of operations) {
    const s = read(`src/app/v2/api/signup/${tail}/route.ts`);
    assert.match(s, /@\/lib\/localBulk183Users(Core|Profile)/);
    assert.doesNotMatch(s, /legacyExpressBridgeRequest|\b501\b|NOT_IMPLEMENTED|TODO|SELECT\s+|INSERT\s+|UPDATE\s+|DELETE\s+FROM/i);
  }
});

test('BULK186: public and authenticated routes keep original method and middleware contracts', () => {
  for (const t of ['change-password', 'profile', 'update-profile']) {
    assert.match(original, new RegExp(`router\\.(?:get|post)\\(\\s*['"]/${t}['"],\\s*authMiddleware`));
  }
  assert.equal(operations.filter(([, method]) => method === 'POST').length, 9);
  assert.equal(operations.filter(([, method]) => method === 'GET').length, 1);
});

test('BULK186: native Users core keeps guarded account writes and secure auth flows', () => {
  const core = read('src/lib/localBulk183UsersCore.ts');
  for (const token of ['bulk183UsersPost', 'bcrypt.compare', 'issueLocalAuthToken', 'verifyLocalAuthToken',
    'timingSafeEqual', 'createHmac', 'qaGate(req', 'adminSessionCookie', 'BULK183_WRITES_ENABLED',
    'BULK183_QA_DB_ACK', 'BULK183_IMPERSONATION_ENABLED', 'getConnection', 'rollback', 'commit']) {
    assert.ok(core.includes(token), token);
  }
  assert.doesNotMatch(core, /legacyExpressBridgeRequest|\b501\b|NOT_IMPLEMENTED/);
});

test('BULK186: profile routes preserve bearer auth and isolated QA multipart protections', () => {
  const profile = read('src/lib/localBulk183UsersProfile.ts');
  for (const token of ['bulk183ProfileGet', 'bulk183ProfilePost', 'ownBearer(req)',
    'BULK183_QA_UPLOAD_ROOT', 'qaGate(req', 'safeMagic', 'writeQaFiles']) {
    assert.ok(profile.includes(token), token);
  }
  assert.doesNotMatch(profile, /legacyExpressBridgeRequest|\b501\b|NOT_IMPLEMENTED/);
});
