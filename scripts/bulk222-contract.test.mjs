import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const s=p=>readFileSync(p,'utf8');
const account=['change-password','enquiries','enquiry-directory','lead-inbox','products','session','sourcing-interest'];
const client=['src/components/products/ProductEnquiryModal.tsx','src/components/products/ProductReviewModal.tsx','src/components/public/CompanyEnquiryModal.tsx','src/lib/accountEdit.ts'];

test('all seven account routes use native direct dispatch and still expose original handlers',()=>{
 for(const name of account){
  const source=s(`src/app/api/account/${name}/route.ts`);
  assert.match(source,/import \{nativeAccountRequest\} from "@\/lib\/localBulk222NativeAccount"/);
  assert.match(source,/nativeAccountRequest\(request,/);
  assert.doesNotMatch(source,/NEXT_PUBLIC_API_BASE_URL|https?:\/\//);
  assert.match(source,/export (?:async )?function (?:GET|POST)/);
 }
});
test('browser enquiry/review and uploads use fixed same-origin native route',()=>{
 const source=s('src/lib/localBulk222BrowserApi.ts');
 assert.match(source,/nativeBrowserApiPath = "\/v2\/api"/);
 for(const file of client){
  const code=s(file);
  assert.match(code,/nativeBrowserApiPath/);
  assert.doesNotMatch(code,/getApiBaseUrl\s*\(|NEXT_PUBLIC_API_BASE_URL/);
 }
});
test('native dispatcher contains no fetch or catch-all bridge',()=>{
 const code=s('src/lib/localBulk222NativeAccount.ts');
 assert.match(code,/import \{NextRequest\} from 'next\/server'/);
 assert.match(code,/new NextRequest\(/);
 assert.doesNotMatch(code,/(?:\blegacyExpressBridgeRequest\b|\bfetch\s*\(|compat-app\.cjs|localLegacyExpressBridge)/);
 assert.match(code,/Native API handler not registered/);
});
test('required native handlers must appear in manifest with correct methods',()=>{
 const code=s('src/lib/localBulk222NativeAccount.ts');
 const required=['signup/profile','signup/change-password','signup/update-profile','enquiries/verify','enquiries/resend-otp','enquiries/submit-otp','enquiries/user-submit-enquiry','enquiries/store','products/company-review','products/server-side','enquiries/by-enquiry','dashboard/get-buyer-interest','dashboard/get-itemtype','dashboard/get-item-subcategory','dashboard/store-item-subcategory'];
 for(const path of required){
  assert.ok(code.includes(`@/app/v2/api/${path}/route`),`missing ${path}`);
  const f=`src/app/v2/api/${path}/route.ts`;
  assert.ok(existsSync(f),`missing native source ${f}`);
  assert.doesNotMatch(s(f),/legacyExpressBridgeRequest|guardedLegacyTicketWrite/);
 }
});
test('dynamic product and enquiry routes, binding and auth forwarding preserved',()=>{
 const code=s('src/lib/localBulk222NativeAccount.ts');
 assert.ok(code.includes('@/app/v2/api/products/[id]/route'));
 assert.ok(code.includes('@/app/v2/api/enquiries/[enquiry_number]/route'));
 assert.ok(code.indexOf('^enquiries/verify$')<code.indexOf('^enquiries/([^/]+)$'),'static enquiries before dynamic');
 assert.ok(code.indexOf('^products/company-review$')<code.indexOf('^products/([^/]+)$'),'static products before dynamic');
 assert.match(code,/params:Promise\.resolve\(params\)/);
 assert.match(code,/authorization/);
 assert.match(code,/origin/);
});
test('mutation guard in native handlers is not bypassed',()=>{
 const core=s('src/lib/localBulk183UsersCore.ts');
 assert.match(core,/BULK183_WRITES_ENABLED/);
 const p=s('src/lib/localBulk183UsersProfile.ts');
 assert.match(p,/qaGate\(/);
 const bridge=s('src/lib/localBulk121TicketWriteBridge.ts');
 assert.match(bridge,/SOURCEINDIA_TICKET_LEGACY_WRITES_ENABLED/);
});
