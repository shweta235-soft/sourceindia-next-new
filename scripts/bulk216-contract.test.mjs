import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {transform} from './bulk216-cutover.mjs';
const root=process.cwd();
const enquiry=()=>readFileSync(join(root,'src/app/admin/enquiry-data/route.ts'),'utf8');
const management=()=>readFileSync(join(root,'src/app/admin/management-data/route.ts'),'utf8');

test('both routes preserve signed Admin session boundary and no write exports',()=>{
 for(const source of [enquiry(),management()]){
  assert.match(source,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)\?\.value\)/);
  assert.match(source,/export async function GET/);
  assert.doesNotMatch(source,/export async function (POST|PATCH|DELETE|PUT)/);
 }
});
test('enquiry detail uses native detail, chat, previous and next with exact UI envelope',()=>{
 const s=enquiry();
 for(const needle of ['bulk181Read(request, number, "detail")','bulk180Read(nativeRequest, "messages")',
  'bulk181Read(request, number, "previous")','bulk181Read(request, number, "next")',
  'seller_category_names','seller_subcategory_names','product_details','messages, previous, next'])
  assert.ok(s.includes(needle),needle);
 assert.match(s,/SOURCEINDIA_BULK216_LEGACY_READS/);
});
test('open enquiry native detail and messages have the exact response envelope',()=>{
 const s=enquiry();
 assert.match(s,/bulk178OpenEnquiry\(request, "detail", id\)/);
 assert.match(s,/bulk178OpenEnquiry\(nativeRequest, "messages"\)/);
 assert.match(s,/record: pick\(item/);
 assert.match(s,/satisfies OpenEnquiryDetailResult/);
});
test('roles export uses only read-only SQL with category_name and soft-delete filter',()=>{
 const s=management();
 assert.match(s,/pool\.execute<RowDataPacket\[\]>/);
 assert.match(s,/tc\.name AS category_name/);
 assert.match(s,/r\.is_delete=0 OR r\.is_delete IS NULL/);
 assert.match(s,/bulk216RolesExport/);
 assert.doesNotMatch(s,/\b(?:INSERT|UPDATE|DELETE FROM|TRUNCATE|ALTER TABLE|DROP TABLE)\b/i);
});
test('Sub Admin combines native grid with address-only read and never exports credentials',()=>{
 const s=management();
 assert.match(s,/subAdminGrid\(request\)/);
 assert.match(s,/listSubAdmin\(request\)/);
 assert.match(s,/addresses\.get\(String\(row\.id\)\)/);
 assert.match(s,/Number\(row\.status\)===1\?"Active":"Inactive"/);
 assert.doesNotMatch(s,/password|remember_token/i);
});
test('all four branches preserve legacy read fallback, and are idempotent',()=>{
 const e=enquiry(),m=management();
 assert.match(e,/if \(!base\) return json\(\{message: "Native enquiry detail unavailable\."\}, 503\)/);
 assert.match(e,/if \(!base\) return json\(\{message: "Native open enquiry detail unavailable\."\}, 503\)/);
 assert.match(m,/if \(!base\) return json\(\{message:"Native roles export unavailable\."\},503\)/);
 assert.match(m,/if \(!base\) return json\(\{message:"Native Sub Admin list unavailable\."\},503\)/);
 assert.equal(transform('enquiry',e),e);assert.equal(transform('management',m),m);
});
test('unrecognized route cannot be patched',()=>{
 assert.throws(()=>transform('enquiry','export async function GET(){}'),/baseline missing/);
 assert.throws(()=>transform('management',''),/baseline missing/);
});
