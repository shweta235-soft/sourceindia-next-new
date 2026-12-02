import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const read=p=>readFileSync(path.join(root,p),'utf8');
const adapter='src/app/admin/submission-data/route.ts';
const helper='src/lib/localBulk219AdminReads.ts';
const history='src/app/admin/user-history-data/route.ts';
test('BULK219: prerequisite and native helper files exist',()=>{
 for(const file of [adapter,helper,history,'src/lib/localBulk127Contacts.ts','src/lib/localBulk142Emails.ts','src/lib/localBulk141MembershipPlans.ts'])assert.ok(existsSync(path.join(root,file)),file);
});
test('signed admin session stays first in submission adapter',()=>{
 const s=read(adapter);assert.match(s,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)/);assert.ok(s.indexOf('readAdminSession(')<s.indexOf('bulk219SubmissionRead('));
});
test('native read is opt-out and legacy fallback stays available',()=>{
 const s=read(adapter),h=read(helper);
 assert.match(s,/bulk219SubmissionRead\(request, path\)/);
 assert.match(s,/bulk219Supports\(kind, action\)/);
 assert.match(s,/NEXT_PUBLIC_API_BASE_URL/);
 assert.match(s,/fetch\(`\$\{base\}\/\$\{path\}`/);
 assert.match(h,/SOURCEINDIA_BULK219_LEGACY_READS/);
});
test('Contacts list and export use native read only',()=>{
 const s=read(helper);assert.match(s,/gridContacts\(/);assert.match(s,/listContacts\(/);assert.match(s,/full_name:/);assert.doesNotMatch(s,/INSERT INTO|UPDATE [a-z]|DELETE FROM/i);
});
test('Emails list and detail use native read only',()=>{
 const s=read(helper);assert.match(s,/emailsServerSide\(/);assert.match(s,/getEmail\(/);assert.match(s,/getStatus:/);
});
test('Membership Plan list detail and export use native read only',()=>{
 const s=read(helper);assert.match(s,/membershipPlanServerSide\(/);assert.match(s,/getMembershipPlan\(/);assert.match(s,/listMembershipPlans\(/);assert.match(s,/MAX_EXPORT_ROWS/);
});
test('User History grid retains compatibility until field/step parity',()=>{
 const s=read(history);assert.match(s,/signup\/server-side/);assert.match(s,/state_data/);assert.match(s,/city_data/);assert.doesNotMatch(s,/bulk219SubmissionRead/);
});
test('native helper independently requires a valid Admin cookie',()=>{
 const s=read(helper);assert.match(s,/readAdminSession\(req\.cookies\.get\(adminSessionCookie\)/);assert.match(s,/,401\)/);
});
