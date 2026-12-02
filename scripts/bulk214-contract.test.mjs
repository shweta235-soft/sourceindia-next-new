import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const get=x=>readFileSync('src/app/admin/'+x+'/route.ts','utf8');
const enquiry=get('enquiry-data'), management=get('management-data'), member=get('member-data'), menu=get('menu-data');
test('all four candidate admin adapters retain signed session guard',()=>{
 for(const s of [enquiry,management,member,menu]) assert.match(s,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)\?\.value\)/);
});
test('native enquiry dashboard grid preserves bounded listing, fallback, and auth cookie',()=>{
 assert.match(enquiry,/bulk179Enquiries\(nativeRequest, "grid"\)/);
 assert.match(enquiry,/dashboard && process\.env\.SOURCEINDIA_BULK214_LEGACY_READS !== "1"/);
 assert.match(enquiry,/cookie: request\.headers\.get\("cookie"\)/);
 assert.match(enquiry,/fetchRecord\(`\$\{path\}\?\$\{upstream\}`\)/);
});
test('native roles GET list uses grid projection, fallback and approved fields',()=>{
 assert.match(management,/getGrid\(nativeReq, "roles"\)/);
 assert.match(management,/bulk214Roles/);
 assert.match(management,/getStatus: Number\(row\.status\)/);
 assert.match(management,/read\(`\$\{kind\}\/server-side\?\$\{query\}`\)/);
});
test('native member detail is id-validated and projects original response shape',()=>{
 assert.match(member,/action === "detail"/);
 assert.match(member,/bulk168Read\(nativeReq, "detail", id\)/);
 assert.match(member,/bulk170SellerGet\(nativeReq, "detail", id\)/);
 assert.match(member,/if \(!ids\.test\(id\)\)/);
 assert.match(member,/pick\(row, \[\.\.\.commonFields, \.\.\.detailFields\]\)/);
 assert.match(member,/if \(response\.status === 404\)/);
});
test('default-deny legacy rollback preserves original adapters and other actions',()=>{
 for(const s of [enquiry,management,member]) assert.match(s,/SOURCEINDIA_BULK214_LEGACY_READS/);
 assert.match(enquiry,/action === "open-detail"/);
 assert.match(enquiry,/const buyer = view === "buyer"/);
 assert.match(management,/action === "options" \|\| action === "export"/);
 assert.match(member,/if \(action === "messages" && kind === "sellers"\)/);
 assert.match(menu,/kind === "shortcut"/);
});
test('no method exported for writes in reviewed adapters',()=>{
 for(const s of [enquiry,management,member,menu]) assert.doesNotMatch(s,/export async function (?:POST|PATCH|PUT|DELETE)\(/);
});
