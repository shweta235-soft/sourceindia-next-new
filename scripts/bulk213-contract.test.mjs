import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const root=process.cwd();
const files=['enquiry-data','mail-history-data','management-data','member-data','menu-data','report-data'];
const read=(name)=>readFileSync(`src/app/admin/${name}/route.ts`,'utf8');
const src=Object.fromEntries(files.map(name=>[name,read(name)]));
const before=(s,a,b)=>s.indexOf(a)>=0 && s.indexOf(b)>s.indexOf(a);
test('BULK213: six Admin GET routes present; original auth preserved',()=>{
 for(const [name,source] of Object.entries(src)){
  assert.match(source,/export async function GET\(request: NextRequest\)/,name);
  assert.ok(before(source,'readAdminSession(', 'NEXT_PUBLIC_API_BASE_URL'),name);
 }
});
test('Enquiry counts use local read and project existing count keys',()=>{
 const s=src['enquiry-data'];assert.match(s,/bulk179Enquiries\(request, "count"\)/);
 assert.match(s,/\["getApprove", "status1", "status2", "status0"\]/);
 assert.ok(before(s,'readAdminSession(', 'bulk179Enquiries(request, "count")'));
});
test('Seller mail list/detail use local read handlers with runtime NextRequest import',()=>{
 const s=src['mail-history-data'];assert.match(s,/import \{ NextRequest, NextResponse \} from "next\/server"/);
 assert.match(s,/sellerMailGrid\(nativeRequest\)/);assert.match(s,/sellerMailDetails\(nativeRequest, code\)/);
 assert.match(s,/SOURCEINDIA_BULK213_LEGACY_READS/);
});
test('Management role options sourced from local roles GET with Admin guard',()=>{
 const s=src['management-data'];assert.match(s,/getList\("roles"\)/);assert.match(s,/kind === "sub_admin" && action === "options"/);
 assert.ok(before(s,'readAdminSession(', 'getList("roles")'));
});
test('Menu front roots and counts use native reads, nested hierarchy normalized',()=>{
 const s=src['menu-data'];assert.match(s,/getMenus\(\)/);assert.match(s,/getMenuCount\(\)/);
 assert.match(s,/Array\.isArray\(row\.sub_menu\)/);assert.match(s,/flat\.push\(row\)/);
 assert.match(s,/kind === "front"/);
});
test('Report states/cities use native read only and sanitized state URL',()=>{
 const s=src['report-data'];assert.match(s,/bulk115StatesForCountry\(new Request\(new URL\("\/v2\/api\/location\/states\/101", request\.url\)\), "101"\)/);
 assert.match(s,/bulk115ByState\(parent\)/);assert.match(s,/nativeLocation/);
});
test('Member native read paths from BULK212 remain untouched',()=>{
 const s=src['member-data'];assert.match(s,/action === "messages"|bulk170SellerGet/);
 assert.match(s,/action === "sourcing"|bulk168Read/);
});
test('Do not modify API bridges/asset modules or any write route',()=>{
 for(const file of ['src/lib/asset.ts','src/lib/localLegacyExpressBridge.ts','src/lib/localBulk121TicketWriteBridge.ts'])
  assert.ok(existsSync(file),`${file} must stay present`);
 for(const name of files)assert.doesNotMatch(src[name],/SOURCEINDIA_BULK213_WRITES_ENABLED/);
});
