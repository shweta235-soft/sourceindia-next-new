import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const sup=read('src/app/admin/support-data/route.ts');
const sub=read('src/app/admin/submission-data/route.ts');
const hist=read('src/app/admin/user-history-data/route.ts');
const helper=read('src/lib/localBulk218AdminReads.ts');
const expected=[
 ['Support Admin cookie boundary',sup,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)/],
 ['Buyers options native and cookie-scoped',sup,/bulk168Read\(nativeRequest\(\), "list"\)/],
 ['Ticket export native and scoped',sup,/bulk218TicketExport\(nativeRequest\(\)\)/],
 ['Ticket categories existing native route retained',sup,/response = await getCategories\(\)/],
 ['Ticket category grid retained',sup,/response = await getCategoryGrid\(nativeRequest\(\)\)/],
 ['Support remote fallback and opt-out retained',sup,/SOURCEINDIA_BULK217_LEGACY_READS/],
 ['Submission Admin cookie boundary',sub,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)/],
 ['Registrations grid still native',sub,/registrationsServerSide\(new NextRequest/],
 ['Registrations export native',sub,/bulk218RegistrationExport\(new NextRequest/],
 ['Legacy export opt-out',sub,/SOURCEINDIA_BULK218_LEGACY_READS/],
 ['Deleted registration filter exactly bound',helper,/WHERE r\.is_delete = \? ORDER BY/],
 ['Export reads bounded',helper,/MAX_EXPORT_ROWS = 25000/],
 ['Ticket category scope in native source',helper,/await listTickets\(req\)/],
 ['Ticket category name join',helper,/category_name: names\.get/],
 ['History native grid not forced',hist,/signup\/server-side/],
];
for(const [name,src,rx] of expected) test(name,()=>assert.match(src,rx));
test('Read-only native helper; no DB writes',()=>{
 assert.match(helper,/readAdminSession/);
 assert.doesNotMatch(helper,/\b(?:INSERT|UPDATE|DELETE|REPLACE|TRUNCATE|DROP)\s+(?:INTO|FROM|TABLE|[a-z_]+)\b/i);
 assert.match(helper,/database\.execute/);
});
test('Unrelated asset and fallback bridges untouched',()=>{
 assert.ok(existsSync('src/lib/asset.ts'));
 assert.ok(existsSync('src/lib/localLegacyExpressBridge.ts'));
});
