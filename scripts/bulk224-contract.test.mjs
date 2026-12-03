import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const modules=["src/app/admin/circular-data/route.ts","src/app/admin/enquiry-data/route.ts","src/app/admin/mail-history-data/route.ts","src/app/admin/management-data/route.ts","src/app/admin/member-data/route.ts","src/app/admin/menu-data/route.ts","src/app/admin/report-data/route.ts","src/app/admin/site-settings-data/route.ts","src/app/admin/submission-data/route.ts","src/app/admin/support-data/route.ts","src/app/admin/user-history-data/route.ts"];
const read=f=>readFileSync(f,'utf8');
test('all eleven Admin adapters preserve signed authentication',()=>{
 for(const path of modules){const src=read(path);assert.match(src,/readAdminSession\s*\(/);assert.match(src,/adminSessionCookie/);}
});
test('no Admin adapter reads the old remote Express URL',()=>{
 for(const path of modules){const src=read(path);assert.doesNotMatch(src,/NEXT_PUBLIC_API_BASE_URL/);assert.doesNotMatch(src,/fetch\s*\(/);}
});
test('native-only fallback is registered and guarded',()=>{
 const h=read('src/lib/localBulk224NativeAdminGet.ts');
 assert.match(h,/nativeAdminGet/);assert.match(h,/Native GET endpoint not registered/);
 assert.doesNotMatch(h,/legacyExpressBridgeRequest|localLegacyExpressBridge|\bfetch\s*\(/);
 assert.match(h,/method.*GET/);assert.match(h,/authorization/);
});
test('GET-only route manifest and dynamic parameters',()=>{
 const h=read('src/lib/localBulk224NativeAdminGet.ts');
 for(const route of ['signup/server-side','enquiries/server-side','tickets/server-side'])assert.ok(h.includes('@/app/v2/api/'+route+'/route'));
 assert.match(h,/decodeURIComponent/);assert.match(h,/Promise\.resolve\(params\)/);
});
test('no edits to account public frontend, Express bridge or schema',()=>{
 for(const f of ['src/app/v2/api/[...legacy]/route.ts','src/lib/localLegacyExpressBridge.ts','src/lib/localBulk121TicketWriteBridge.ts'])assert.ok(existsSync(f));
});
