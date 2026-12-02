import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (path) => readFileSync(path,'utf8');
const buyer = src('src/app/admin/enquiry-data/route.ts');
const menu = src('src/app/admin/menu-data/route.ts');
const patch = src('scripts/bulk215-cutover.mjs');

test('both Admin routes retain signed-cookie authentication before native reads', () => {
  for (const code of [buyer,menu]) {
    assert.match(code,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)\?\.value\)/);
    assert.ok(code.indexOf('readAdminSession(')<code.indexOf('const bulk215'), 'Admin gate must precede BULK215 code');
    assert.match(code,/export async function GET\(/);
  }
});
test('buyer native GET has server-only token and strict rollback/response checks', () => {
  assert.match(buyer,/import \{ buyerEnquiryList \} from "@\/lib\/localBulk193BuyerEnquiries"/);
  assert.match(buyer,/const bulk215Buyer/);
  assert.match(buyer,/SOURCEINDIA_BULK215_LEGACY_READS !== "1"/);
  assert.match(buyer,/SOURCEINDIA_ADMIN_READ_API_TOKEN/);
  assert.match(buyer,/buyerEnquiryList\(nativeReq, "admin"\)/);
  assert.match(buyer,/Array\.isArray\(nativeData\.data\)/);
  assert.match(buyer,/if \(!base\) throw new UpstreamError\(503\)/);
  assert.ok(!buyer.includes('NEXT_PUBLIC_ADMIN_READ_API_TOKEN'));
});
test('shortcut GET uses existing read-only native handler and retains former adapter', () => {
  assert.match(menu,/import \{ listShortcuts \} from "@\/lib\/localBulk135Shortcuts"/);
  assert.match(menu,/bulk215Shortcut/);
  assert.match(menu,/listShortcuts\(request\)/);
  assert.match(menu,/SOURCEINDIA_BULK215_LEGACY_READS !== "1"/);
  assert.match(menu,/shortcut\/shortcut_menus/);
  assert.match(menu,/await fetch\(`\$\{base\}\/\$\{path\}`/);
});
test('existing BULK213/214 native routes remain and are not reimplemented', () => {
  assert.match(buyer,/BULK213: native counts/);
  assert.match(buyer,/BULK214: verified native read/);
  assert.match(menu,/getMenus, getMenuCount/);
  assert.match(menu,/SOURCEINDIA_BULK213_LEGACY_READS/);
});
test('new helper has only GET source edits and reports no authenticated parity proof', () => {
  assert.match(patch,/authenticated_live_parity:'NOT_VERIFIED'/);
  assert.match(patch,/writes_executed:false/);
  assert.ok(!/\b(?:POST|PUT|PATCH|DELETE)\s+\/admin\//.test(patch));
  assert.match(patch,/source reverted/);
});
test('protected original helpers are unchanged; no writes are exercised by test suite', () => {
  assert.match(src('src/lib/localBulk135Shortcuts.ts'),/export async function listShortcuts/);
  assert.match(src('src/lib/localBulk193BuyerEnquiries.ts'),/export async function buyerEnquiryList/);
  assert.ok(!buyer.includes('BULK215_ALLOW_WRITES'));
});
