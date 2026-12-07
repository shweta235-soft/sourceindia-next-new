import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const reports=read('src/lib/adminReports.ts');
const adapter=read('src/app/admin/site-settings-data/route.ts');
const native=read('src/lib/localBulk136Settings.ts');
const options=read('src/app/admin/report-data/route.ts');
test('countries defined exactly once with native location path and id/name fields',()=>{
 const keys=[...reports.matchAll(/^\s*countries:\s*\{/gm)]; assert.equal(keys.length,1);
 assert.match(reports,/countries:\s*\{\s*path:\s*['"]location\/countries['"],\s*fields:\s*\[['"]id['"],\s*['"]name['"]\]/);
});
test('report options allowlist uses reportSources, native router, and sends array projection',()=>{
 assert.match(options,/Object\.hasOwn\(reportSources,\s*key\)/);
 assert.match(options,/nativeAdminGet\(/);assert.match(options,/Array\.isArray\(rows\)/);
 assert.match(options,/readAdminSession/);
 assert.ok(existsSync('src/app/v2/api/location/countries/route.ts'));
});
test('site-settings adapter remains protected by signed Admin session',()=>{
 assert.match(adapter,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)\?\.value\)/);
 assert.match(adapter,/\}\s*,\s*401\)/);
 assert.match(adapter,/Cache-Control[^\n]*private, no-store/);
});
test('existing server-only private bearer route remains unchanged and guarded',()=>{
 assert.match(native,/function readGate\s*\(/);
 assert.match(native,/SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN/);
 assert.match(native,/export async function getSite\(req:NextRequest\)\{if\(!readGate\(req\)\)/);
 const route=read('src/app/v2/api/settings/site/route.ts');assert.match(route,/getSite\(req\)/);
});
test('new internal site reader validates signed cookie before private DB read',()=>{
 assert.match(native,/export async function getSiteForSignedAdmin\(req:NextRequest\)/);
 const scope=native.slice(native.indexOf('export async function getSiteForSignedAdmin'));
 assert.ok(scope.indexOf('readAdminSession')>=0 && scope.indexOf('readAdminSession')<scope.indexOf("formatted('site_settings')"));
 assert.match(scope,/status:401/);assert.match(scope,/Cache-Control['"]:\s*['"]private, no-store/);
 assert.doesNotMatch(scope,/fetch\s*\(/);
});
test('adapter preserves private token behavior and otherwise uses signed Admin direct native reader',()=>{
 assert.match(adapter,/privateToken\.length\s*>=\s*32/);
 assert.match(adapter,/await getSite\(nativeRequest\)/);
 assert.match(adapter,/await getSiteForSignedAdmin\(request\)/);
 assert.doesNotMatch(adapter,/await nativeAdminGet\(/);
 assert.doesNotMatch(adapter,/NEXT_PUBLIC_API_BASE_URL|\bfetch\s*\(/);
});
test('settings adapter still projects non-password fields only',()=>{
 assert.match(adapter,/type\s*!==\s*['"]password['"]/);
 assert.match(adapter,/Object\.fromEntries\(fields\.map/);
 assert.match(adapter,/smtp_tls/);
});
test('existing legacy bridge default-deny remains present',()=>{
 const bridge=read('src/lib/localLegacyExpressBridge.ts');
 assert.match(bridge,/SOURCEINDIA_LEGACY_BRIDGE_ENABLED/);
 const handler=read('src/app/v2/api/[...legacy]/route.ts');assert.match(handler,/SOURCEINDIA_LEGACY_BRIDGE_ENABLED/);
});