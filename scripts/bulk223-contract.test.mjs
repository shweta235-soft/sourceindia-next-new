import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const src=p=>readFileSync(p,'utf8');
const admin=src('src/app/api/admin-session/route.ts');
const settings=src('src/app/api/site-settings/route.ts');
const tracking=src('src/app/api/support/track/route.ts');
const helper=src('src/lib/localBulk223PublicTicketTracking.ts');
const api=src('src/lib/api.ts');
const proxy=src('src/proxy.ts');

test('admin login uses native BULK196 and retains the signed session and origin check',()=>{
  assert.match(admin,/bulk196AdminLogin\(new Request\(/);
  assert.match(admin,/sameOrigin\(request\)/);
  assert.match(admin,/adminSessionSecret\(/);
  assert.match(admin,/adminUpstreamExpiry\(token, now\)/);
  assert.match(admin,/encodeAdminSession\(/);
  assert.match(admin,/result\.cookies\.set\(adminSessionCookie/);
  assert.doesNotMatch(admin,/NEXT_PUBLIC_API_BASE_URL|fetch\(endpoint/);
});
test('public settings use native safe allowlisted handler and no upstream',()=>{
  assert.match(settings,/await getFrontSite\(\)/);
  for(const key of ['publicKeys','homeKeys','publicMenu','select(settings, publicKeys)','select(record(settings.home_settings), homeKeys)'])assert.ok(settings.includes(key),key);
  assert.doesNotMatch(settings,/NEXT_PUBLIC_API_BASE_URL|fetch\(/);
  const safe=src('src/lib/localBulk136Settings.ts');
  assert.match(safe,/const excluded/);
});
test('ticket tracking is read-only, scoped by email and number, with no returned token',()=>{
  assert.match(tracking,/readPublicTicketDetails\(number,email\)/);
  assert.match(tracking,/validTicketNumber\(number\)/);
  assert.match(tracking,/ticket\.email/);
  assert.doesNotMatch(tracking,/NEXT_PUBLIC_API_BASE_URL|fetch\(|access\.token/);
  assert.match(helper,/WHERE t\.ticket_id=\? AND LOWER\(t\.email\)=\? AND t\.is_complete=1/);
  assert.match(helper,/WHERE ticket_id=\? ORDER BY created_at ASC/);
  assert.match(helper,/\[number,email\]/);
  assert.match(helper,/\[ticket\.id\]/);
  assert.doesNotMatch(helper,/\b(?:INSERT|UPDATE|DELETE|REPLACE|TRUNCATE|DROP|ALTER)\s+(?:INTO|TABLE|FROM|\w)/i);
  const executable=helper.split('\n').filter(line=>!line.trimStart().startsWith('//')).join('\n');
  assert.doesNotMatch(executable,/\bSELECT\s+[^\n]*\bt\.token\b|\btoken\s*:/i);
});
test('central browser API remains same-origin and server has no Express fallback',()=>{
  assert.match(api,/const nativeApiPath = "\/v2\/api"/);
  assert.match(api,/SOURCEINDIA_NEXT_ORIGIN/);
  assert.match(api,/typeof window === "undefined"/);
  assert.match(api,/url\.origin \+ nativeApiPath/);
  assert.doesNotMatch(api,/NEXT_PUBLIC_API_BASE_URL|legacyServerBase/);
});
test('proxy retains signed admin boundary and returns 401 for all admin API paths',()=>{
  assert.match(proxy,/readAdminSession\(/);
  assert.match(proxy,/adminSessionCookie/);
  assert.match(proxy,/pathname\.startsWith\("\/admin\/api\/"\)/);
  assert.match(proxy,/if \(!session && adminFaqApi\)/);
  assert.match(proxy,/status: 401/);
  assert.match(proxy,/destination\.pathname = "\/admin\/login"/);
  assert.match(proxy,/matcher: "\/admin\/:path\*"/);
});
test('native backend routes and QA write safeguards still exist',()=>{
  for(const name of ['src/app/v2/api/admin/login/route.ts','src/app/v2/api/settings/front-site/route.ts','src/lib/localBulk122TicketNative.ts'])assert.ok(existsSync(name),name);
  const native=src('src/lib/localBulk122TicketNative.ts');
  assert.match(native,/ticketQaGate/);
  assert.match(native,/SOURCEINDIA_TICKET_NATIVE_WRITES_ENABLED/);
});
