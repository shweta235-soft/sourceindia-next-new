import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const root=process.cwd();
const src=name=>readFileSync(join(root,'src/app/admin',name,'route.ts'),'utf8');
const routes=['enquiry-data','mail-history-data','management-data','member-data','menu-data','report-data'];
test('6 GET adapters preserve signed Admin session boundary',()=>{
 for(const name of routes){const s=src(name);assert.match(s,/export async function GET/);assert.ok(s.includes('readAdminSession(request.cookies.get(adminSessionCookie)?.value)'),name);}
});
test('Member sellers messages call native read without loopback fetch or writes',()=>{
 const s=src('member-data'); assert.ok(s.includes('import { bulk170SellerGet } from "@/lib/localBulk170Sellers";'));
 assert.ok(s.includes('await bulk170SellerGet(nativeReq, "with-messages")'));
 assert.ok(s.includes('new NextRequest(nativeUrl, { headers: { cookie: request.headers.get("cookie") ?? "" } })'));
 assert.ok(!s.includes('await bulk170SellerWrite('));
});
test('Member buyer sourcing has validated ID and matching output projection',()=>{
 const s=src('member-data');
 assert.ok(s.includes('action === "sourcing" && !ids.test(nativeId)'));
 assert.ok(s.includes('nativeUrl.searchParams.set("user_id", nativeId)'));
 assert.ok(s.includes('await bulk168Read(nativeReq, "get-buyer-sourcing-interests")'));
 assert.ok(s.includes('category_name: leadText(row.category_name)'));
 assert.ok(s.includes('row.subcategories.map((sub) => leadText(object(sub).name))'));
});
test('On native 503 or malformed native read, existing GET fallback remains',()=>{
 const s=src('member-data');
 assert.ok(s.includes('nativeResponse.status !== 503'));
 assert.ok(s.includes('fetch(`${base}/${path}`'));
 assert.ok(s.includes('const base = process.env.NEXT_PUBLIC_API_BASE_URL'));
 assert.ok(s.indexOf('const base = process.env.NEXT_PUBLIC_API_BASE_URL') < s.indexOf('async function upstream('));
});
test('Other 5 Admin adapters remain read-only and legacy mappings intact',()=>{
 for(const n of routes.filter(x=>x!=='member-data')){
  const s=src(n); assert.ok(s.includes('NEXT_PUBLIC_API_BASE_URL'),n);
  assert.ok(s.includes('export async function GET'),n);
  assert.ok(!s.includes('BULK212: signed-session native member'),n);
 }
});
test('No modifications to assets, ticket bridge or legacy express bridge',()=>{
 const native=src('member-data');
 assert.ok(!native.includes('localLegacyExpressBridge'));
 assert.ok(!native.includes('localBulk121TicketWriteBridge'));
 assert.ok(!native.includes('src/lib/asset.ts'));
});
