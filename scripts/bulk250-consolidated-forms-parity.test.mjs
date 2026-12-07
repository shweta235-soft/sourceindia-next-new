import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = (path) => readFileSync(path, 'utf8');
const management = source('src/components/admin/AdminManagement.tsx');
const route = source('src/app/admin/management-write/route.ts');
const admin = source('src/components/admin/AdminShell.tsx');
const css = source('src/app/globals.css');
const buyer = source('src/components/admin/MemberBuyerForm.tsx');
const buyerRoute = source('src/app/admin/buyer-write/route.ts');
const buyerBackend = source('src/lib/localBulk169BuyersWrites.ts');
const userFooter = source('src/components/layout/UserFooter.tsx');
test('Sub Admin Save submits to cookie-scoped admin route, not public /v2/api', () => {
 assert.match(management, /saveForm\(event\)/);
 assert.match(management, /\/admin\/management-write/);
 assert.doesNotMatch(management, /<button[^>]+type="submit"[^>]+disabled>/);
});
test('Admin save reports server errors and refreshes the grid', () => {
 assert.match(management, /setMutationError/);
 assert.match(management, /setRefreshVersion/);
 assert.match(management, /saving \? "Saving/);
});
test('Actions require a confirmation and use bounded IDs', () => {
 assert.match(management, /kind: "selected"/);
 assert.match(management, /confirmAction\(\)/);
 assert.match(route, /Invalid record ID/);
});
test('Management write gate checks signed Admin cookie', () => {
 assert.match(route, /readAdminSession\(req\.cookies\.get\(adminSessionCookie\)/);
 assert.match(route, /LOWER\(TRIM\(r\.name\)\)='admin'/);
});
test('Management operations require explicit production opt-in and same-origin', () => {
 assert.match(route, /productionWritesEnabled\(\)/);
 assert.match(route, /Same-origin Admin request required/);
 assert.doesNotMatch(route, /return null;\s*\/\/ allow any/);
});
test('Sub Admin and Role operations reuse backend validation and hashing', () => {
 assert.match(route, /createSubAdmin\(req\)/);
 assert.match(route, /bulk173RolesWrite\(req, "create"\)/);
});
test('Add/Edit Buyer form has editable state and a save handler', () => {
 assert.match(buyer, /setForm/);
 assert.match(buyer, /onChange=/);
 assert.match(buyer, /Save Buyer/);
 assert.match(buyer, /fetch\(url, \{ method:/);
 assert.doesNotMatch(buyer, /Form preview\. Saving is unavailable/);
});
test('Buyer form validates country/state/city and images before sending', () => {
 assert.match(buyer, /!form\.country \|\| !form\.state \|\| !form\.city/);
 assert.match(buyer, /validImage\(profileFile\)/);
 assert.match(buyer, /validImage\(companyFile\)/);
});
test('Buyer route requires active Admin and same-origin, with opt-in', () => {
 assert.match(buyerRoute, /readAdminSession/);
 assert.match(buyerRoute, /LOWER\(TRIM\(r\.name\)\)='admin'/);
 assert.match(buyerRoute, /productionWritesEnabled\(\)/);
 assert.match(buyerRoute, /Same-origin Admin request required/);
});
test('Buyer service keeps hashed password and database transactions', () => {
 assert.match(buyerBackend, /bcrypt\.hash/);
 assert.match(buyerBackend, /conn\.beginTransaction\(\)/);
 assert.match(buyerBackend, /safeAdmin\(conn,adminId\)/);
});
test('Buyer images have safe unique names and 3MB file bounds', () => {
 assert.match(buyerBackend, /randomBytes\(16\)/);
 assert.match(buyerBackend, /si183-/);
 assert.match(buyerBackend, /maxImage=3\*1024\*1024/);
});
test('Buyer backend writes still require Admin auth and same-origin', () => {
 assert.match(buyerBackend, /auth\(req\)/);
 assert.match(buyerBackend, /adminFaqSameOrigin\(req\)/);
});
test('Admin Footer matches React 2026 copyright text', () => {
 assert.match(admin, /Copyright © 2026\. All right reserved\./);
 assert.match(source('src/components/admin/admin.module.css'), /\.adminFooter/);
});
test('User Footer matches React fixed text', () => {
 assert.match(userFooter, /Copyright © 2026\. All right reserved\./);
});
test('Public ELCINA CTA has no underline and inherits React orange', () => {
 assert.match(css, /\.mainHeader \.post-btn/);
 assert.match(css, /text-decoration:none!important/);
 assert.match(css, /var\(--color-orange/);
});
test('No database schema modifications or file uploads in this contract script', () => {
 assert.doesNotMatch(route+buyerRoute, /ALTER TABLE|DROP TABLE|CREATE TABLE/);
 assert.doesNotMatch(source('src/components/admin/AdminShell.tsx'), /eval\(/);
});
