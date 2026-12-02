import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = path => readFileSync(path,'utf8');
const admins=['circular','enquiry','home-settings','mail-history','management','member','menu','report'];
test('browser API base is native same-origin, server migration retains explicit compatibility',()=>{
 const src=read('src/lib/api.ts');
 assert.match(src,/const nativeApiPath = "\/v2\/api";/);
 assert.match(src,/typeof window === "undefined"/);
 assert.match(src,/SOURCEINDIA_NEXT_ORIGIN/);
 assert.match(src,/: nativeApiPath;/);
 assert.match(src,/export async function apiFetch/);
 assert.match(src,/export function getApiBaseUrl/);
});
test('admin cookie remains signed, expiry-bound and same-origin',()=>{
 const src=read('src/lib/adminSession.ts');
 for(const token of ['si_admin_session','createHmac','timingSafeEqual','maxAdminSessionAge','session.expires','readAdminSession']) assert.ok(src.includes(token),token);
 assert.ok(!src.includes('NEXT_PUBLIC_API_BASE_URL'),'admin session must not depend on legacy API');
});
test('native home settings adapter checks admin session before DB read and preserves shaping',()=>{
 const src=read('src/app/admin/home-settings-data/route.ts');
 assert.match(src,/import \{ getHome \} from "@\/lib\/localBulk136Settings";/);
 assert.match(src,/const response = await getHome\(\);/);
 assert.doesNotMatch(src,/fetch\(`\$\{base\}\/settings\/home/);
 const guard=src.indexOf('readAdminSession(request.cookies.get(adminSessionCookie)?.value)');
 const call=src.indexOf('await getHome()');
 assert.ok(guard>=0&&call>guard,'admin guard must precede native call');
 assert.match(src,/Object\.fromEntries\(fields\.map/);
 const native=read('src/lib/localBulk136Settings.ts');assert.match(native,/export async function getHome\s*\(/);
});
test('first eight admin routes retain admin guards and GET exports',()=>{
 for(const slug of admins){const p=`src/app/admin/${slug}-data/route.ts`;assert.ok(existsSync(p),p);const src=read(p);assert.match(src,/export async function GET/);assert.ok(src.includes('adminSessionCookie')&&src.includes('readAdminSession'),p);}
});
test('circular history stays native and no changes to asset or legacy bridges',()=>{
 const src=read('src/app/admin/circular-data/route.ts');
 assert.match(src,/newsletterHistoriesServerSide/);
 assert.match(src,/action === "history"/);
 for(const p of ['src/lib/asset.ts','src/lib/localBulk121TicketWriteBridge.ts','src/lib/localLegacyExpressBridge.ts']) assert.ok(existsSync(p),p);
});
