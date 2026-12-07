import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const dashboard=readFileSync('src/components/account/UserDashboard.tsx','utf8');
const selfRoute=readFileSync('src/app/v2/api/sellers/me/message/route.ts','utf8');
const adminRoute=readFileSync('src/lib/localBulk171Sellers.ts','utf8');
const buyerRoute=readFileSync('src/lib/localBulk185Dashboard.ts','utf8');
const countRoute=readFileSync('src/lib/localBulk178OpenEnquiries.ts','utf8');

test('seller never calls admin-only seller-message/:id',()=>{
  assert.doesNotMatch(dashboard,/sellers\/seller-message\/\$\{id\}/);
  assert.match(dashboard,/accountRead<[^>]*\{[^}]*message[^}]*\}[^>]*>\(\x60sellers\/me\/message\x60/);
});
test('buyer-only product/company recommendations never requested from seller dashboard',()=>{
  assert.match(dashboard,/if\s*\(!seller\)\s*for\s*\(const\s+\[key,\s*path\]/);
  assert.match(dashboard,/\{!seller\s*&&\s*<Recommendations\s+items=/);
  assert.match(dashboard,/\{!seller\s*&&\s*<Recommendations\s+sellers\s+items=/);
});
test('seller self-message derives user ID from signed token, not URL',()=>{
  assert.match(selfRoute,/await\s+ownBearer\(request\)/);
  assert.match(selfRoute,/Number\(actor\.user\.is_seller\)!==1/);
  assert.match(selfRoute,/WHERE user_id=\?/);
  assert.match(selfRoute,/\[actor\.id\]/);
  assert.doesNotMatch(selfRoute,/searchParams|params\.userId|request\.json\(|req\.body/);
});
test('seller-only self-message remains a read-only GET with minimal data projection',()=>{
  assert.match(selfRoute,/export async function GET\(/);
  assert.match(selfRoute,/SELECT message FROM seller_messages/);
  assert.match(selfRoute,/Cache-Control.*private, no-store/);
  assert.match(selfRoute,/Vary.*Authorization/);
  assert.doesNotMatch(selfRoute,/\b(INSERT|UPDATE|DELETE|REPLACE)\s+(?:INTO|FROM|seller_messages)|SELECT\s+\*/);
});
test('Admin seller endpoints are still admin-session restricted',()=>{
  assert.match(adminRoute,/if\(sellerAdmin\(req\)===null\)return sellerError\(401/);
  assert.match(adminRoute,/if\(which==='seller-message'\)/);
});
test('Buyer recommendation endpoints remain buyer-only and token-owned',()=>{
  assert.match(buyerRoute,/if\(actor\.id!==uid\)return reply\(/);
  assert.match(buyerRoute,/if\(Number\(actor\.user\.is_seller\)!==0\)return reply\(/);
});
test('Seller open-enquiry count continues to use existing read-only path',()=>{
  assert.match(dashboard,/open_enquiries\/count\/\$\{id\}/);
  assert.match(countRoute,/totalOpenEnquiries:Number\(rows\[0\]\?\.total\?\?0\)/);
});
