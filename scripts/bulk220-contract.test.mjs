import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const history = readFileSync('src/app/admin/user-history-data/route.ts','utf8');
const submissions = readFileSync('src/app/admin/submission-data/route.ts','utf8');
const helper = readFileSync('src/lib/localBulk219AdminReads.ts','utf8');
const once=(text,needle)=>text.split(needle).length-1;

test('signed Admin session remains before user-history data reads',()=>{
  assert.match(history,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)\?\.value\)/);
  assert.ok(history.indexOf('readAdminSession(')<history.indexOf('async function read(path: string)'));
});
test('default list has scoped native read switch and cookie forwarding',()=>{
  assert.equal(once(history,'const nativeHistoryList ='),1);
  assert.match(history,/SOURCEINDIA_BULK220_LEGACY_READS !== "1"/);
  assert.match(history,/path\.startsWith\("signup\/server-side\?"\)/);
  assert.match(history,/bulk182Users\(new NextRequest\(new URL\(`\/v2\/api\/\$\{path\}`, request.url\)/);
  assert.match(history,/headers:\s*\{ cookie: request.headers.get\("cookie"\) \?\? "" \}/);
});
test('step filtering and steps sorting still use legacy backend',()=>{
  assert.match(history,/!\(params\.get\("mail_type"\) \?\? ""\)\.trim\(\)/);
  assert.match(history,/params\.get\("sortBy"\) !== "steps"/);
  assert.match(history,/!request\.nextUrl\.searchParams\.get\("mail_type"\)/);
  assert.match(history,/SOURCEINDIA_BULK220_LEGACY_READS !== "1"/);
  assert.match(history,/fetch\(`\$\{base\}\/\$\{path\}`/);
});
test('native grid projects missing UI fields; legacy result projection unchanged',()=>{
  assert.match(history,/if \(!nativeHistoryList\) return pick\(item, listFields\)/);
  for(const value of ['steps: row.step','state_data: row.state_name','city_data: row.city_name']) assert.ok(history.includes(value),value);
  assert.match(history,/return pick\(\{[\s\S]*?state_data:[\s\S]*?city_data:[\s\S]*?\}, listFields\)/);
});
test('native list without configured legacy API is allowed, while filtered legacy path stays guarded',()=>{
  assert.match(history,/!nativeHistoryExport && !nativeHistoryList\)/);
  assert.match(history,/const nativeHistoryExport =/);
});
test('7 BULK219 Contacts Emails Membership actions remain native',()=>{
  assert.match(submissions,/bulk219SubmissionRead/);
  for(const k of ['contacts','emails','membership_plan']) assert.ok(helper.includes(`kind==='${k}'`));
  for(const k of ['gridContacts','listContacts','emailsServerSide','getEmail','membershipPlanServerSide','getMembershipPlan','listMembershipPlans']) assert.ok(helper.includes(k),k);
});
test('no credential values are selected by BULK220 field projection',()=>{
  const p=history.match(/if \(!nativeHistoryList\) return pick\(item, listFields\);([\s\S]*?)\}, listFields\);/);
  assert.ok(p,'expected native-only projection');
  assert.doesNotMatch(p[1],/password|remember_token|otp|secret|real_password/i);
});
test('all adapters maintain their signed Admin gate',()=>{
  assert.match(submissions,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)/);
  assert.match(history,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)/);
});
