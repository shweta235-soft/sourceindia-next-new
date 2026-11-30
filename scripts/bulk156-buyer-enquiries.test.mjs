import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const s=readFileSync('src/lib/localBulk156BuyerEnquiries.ts','utf8');
for(const endpoint of ['admin','admin-list','user'])test(`${endpoint} is native`,()=>{const p=`src/app/v2/api/buyerenquiry/${endpoint}/route.ts`;const x=readFileSync(p,'utf8');assert.match(x,/export async function GET/);assert.match(x,/buyerEnquiryGet/)});
test('source module is read-only and admin authorized',()=>{assert.match(s,/authorizedAdminFaq\(req\)/);assert.doesNotMatch(s,/\bINSERT\b|\bUPDATE\b|\bDELETE FROM\b/i)});
test('user JWT verified and restricted to actor',()=>{assert.match(s,/verifyLocalAuthToken/);assert.match(s,/loggedIn!\.id/);assert.match(s,/b\.user_id=\? OR b\.reciever_id=\?/)});
test('sort identifiers allowlisted and values bound',()=>{assert.match(s,/const sortable:/);assert.match(s,/db\.execute/);assert.match(s,/\? OR b\.message LIKE \?/)});
