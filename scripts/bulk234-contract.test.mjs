import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(p,'utf8');
const gateway='src/app/admin/dashboard-native-data/route.ts';
const helper='src/lib/adminDashboardFetch.ts';
const dashboard=read('src/app/admin/(protected)/dashboard/page.tsx');
const stock=read('src/components/admin/DashboardStockCharts.tsx');
const native=read('src/lib/localBulk224NativeAdminGet.ts');
const backend=read(gateway);
const browser=read(helper);
test('Admin pages are client components, not server-side fetch wrappers',()=>{
 assert.match(dashboard,/"use client"/);assert.match(stock,/"use client"/);
 assert.match(read('src/app/admin/(protected)/sellers/page.tsx'),/kind="sellers" variant="all"/);
 assert.match(read('src/app/admin/(protected)/inactive_sellers/page.tsx'),/kind="sellers" variant="inactive"/);
});
test('HttpOnly Admin cookie remains Path=/admin and is never exposed as JavaScript value',()=>{
 assert.match(read('src/app/api/admin-session/route.ts'),/path:\s*["']\/admin["']/);
 assert.doesNotMatch(browser,/document\.cookie|localStorage|sessionStorage/);
});
test('Dashboard counts go to cookie-scoped admin helper',()=>{
 assert.match(dashboard,/adminDashboardFetch as apiFetch/);
 for(const path of ['sellers/count','buyers/count','categories/count','sub_categories/count','item_category/count','item_sub_category/count','items/count','products/count','enquiries/count'])assert.ok(dashboard.includes(path));
});
test('Seller Buyer Enquiry charts all use signed admin helper and retain response parsing',()=>{
 assert.match(stock,/adminDashboardFetch as apiFetch/);
 for(const path of ['sellers/chart','buyers/chart','enquiries/chart'])assert.ok(stock.includes(path));
 assert.match(stock,/\.filter\(\(row\)\s*=>/);
});
test('Gateway only dispatches explicit counts charts and master, no Express fetch',()=>{
 for(const p of ['sellers/count','buyers/count','enquiries/count','sellers/chart','buyers/chart','enquiries/chart','categories/master'])assert.ok(backend.includes(p));
 assert.match(backend,/nativeAdminGet\(request,nativePath/);
 assert.doesNotMatch(backend,/legacyExpressBridge|NEXT_PUBLIC_API_BASE_URL|fetch\(/);
 assert.match(backend,/Unsupported dashboard resource/);
});
test('Signed Admin guard and private no-store response remain mandatory',()=>{
 assert.match(backend,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)/);
 assert.match(backend,/private, no-store/);
 assert.match(backend,/Vary.*Cookie/);
 assert.match(native,/readAdminSession/);
});
test('Browser request stays same-origin and never sends a user-controlled URL',()=>{
 assert.match(browser,/new URL\('\/admin\/dashboard-native-data'/);
 assert.match(browser,/credentials:'same-origin'/);
 assert.match(browser,/method:'GET'/);
 assert.doesNotMatch(browser,/http:\/\/|https:\/\//);
});
test('New dashboard API has JSON 401 bypass at proxy, but retains own signed auth guard',()=>{
 const proxy=read('src/proxy.ts');
 assert.match(proxy,/BULK234_PROXY_JSON_401/);
 assert.match(proxy,/pathname === "\/admin\/dashboard-native-data"/);
 assert.match(backend,/Admin session required/);
});
test('Sellers API client uses cookie-scoped /admin/member-data with actual UI filters',()=>{
 const client=read('src/lib/adminMembers.ts');
 assert.match(client,/\/admin\/member-data/);
 assert.match(client,/credentials: "same-origin"/);
 const view=read('src/components/admin/MemberListing.tsx');
 for(const item of ['approve_date','sortBy','variant','filteredRecords'])assert.ok(view.includes(item));
});
test('Native Seller adapter preserves signed session and real rows/counts',()=>{
 const adapter=read('src/app/admin/member-data/route.ts');
 assert.match(adapter,/readAdminSession/);
 assert.match(adapter,/nativeAdminGet\(/);
 assert.match(adapter,/totalRecords/);
 assert.match(adapter,/filteredRecords/);
});
test('All new TypeScript parses without syntactic diagnostics',()=>{
 for(const path of [gateway,helper,'src/app/admin/(protected)/dashboard/page.tsx','src/components/admin/DashboardStockCharts.tsx','src/lib/adminMembers.ts']){
  assert.ok(existsSync(path));
  const sf=ts.createSourceFile(path,read(path),ts.ScriptTarget.Latest,true,path.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  assert.equal(sf.parseDiagnostics.length,0,path+': '+sf.parseDiagnostics.map(x=>x.messageText).join(','));
 }
});