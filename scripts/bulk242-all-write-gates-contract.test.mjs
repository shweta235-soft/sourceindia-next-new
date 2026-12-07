import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(rel)=>readFileSync('src/lib/'+rel,'utf8');
const inventory=["localAdminFaqWriteHttp.ts", "localAdminTestimonialWriteHttp.ts", "localBulk102Http.ts", "localBulk104Admin.ts", "localBulk106Admin.ts", "localBulk107Writes.ts", "localBulk108Content.ts", "localBulk111Dashboard.ts", "localBulk121TicketWriteBridge.ts", "localBulk122TicketNative.ts", "localBulk124TicketCategories.ts", "localBulk125KnowledgeCenter.ts", "localBulk126Applications.ts", "localBulk127Contacts.ts", "localBulk128FrontMenu.ts", "localBulk135Shortcuts.ts", "localBulk136Settings.ts", "localBulk138HomeBanners.ts", "localBulk139BannerWrites.ts", "localBulk141MembershipPlans.ts", "localBulk142Emails.ts", "localBulk143InterestCategories.ts", "localBulk144InterestSubcategories.ts", "localBulk145Newsletters.ts", "localBulk147Registrations.ts", "localBulk149SellerMailHistories.ts", "localBulk150SubAdmin.ts", "localBulk151SubCategories.ts", "localBulk152SubCategories.ts", "localBulk153FaqCategoryWrites.ts", "localBulk157ItemCategory.ts", "localBulk158ItemCategoryWrites.ts", "localBulk159Items.ts", "localBulk161ItemSubcategory.ts", "localBulk163Keywords.ts", "localBulk167PagesWrite.ts", "localBulk170SellerCreate.ts", "localBulk170Sellers.ts", "localBulk171Sellers.ts", "localBulk172SellerMail.ts", "localBulk173RolesWrites.ts", "localBulk174Categories.ts", "localBulk176CategoriesWrites.ts", "localBulk177TestimonialsFiles.ts", "localBulk178OpenEnquiries.ts", "localBulk179OpenEnquiryWrites.ts", "localBulk180EnquiriesWrites.ts", "localBulk181EnquiriesMail.ts", "localBulk181EnquiriesWrites.ts", "localBulk182EnquirySubmissions.ts", "localBulk183UsersCore.ts", "localBulk183UsersProfile.ts", "localBulk184Users.ts", "localBulk185Dashboard.ts", "localBulk188Products.ts", "localBulk189FaqWrites.ts", "localBulk189ProductWrites.ts", "localBulk190ActivityWrites.ts", "localBulk190FaqWrites.ts", "localBulk190SeoWrites.ts", "localBulk191CoreActivityWrites.ts", "localBulk200Safety.ts", "localContentWriteHttp.ts"];test('All recognized Admin/Seller/Buyer write gating modules are explicitly opt-in',()=>{
  for(const file of inventory){
   const s=read(file);
   assert.ok(s.includes('productionWritesEnabled'),file+' missing release gate');
  }
});
test('Admin production writes remain session and same-origin protected',()=>{
  const s=read('sourceindiaProductionWrites.ts');
  assert.match(s,/readAdminSession/);
  assert.match(s,/Same-origin write required/);
  assert.match(s,/SOURCEINDIA_ENABLE_PRODUCTION_WRITES === 'true'/);
});
test('No default-on flag and hidden GET writes remain denied',()=>{
  const open=read('localBulk178OpenEnquiries.ts');
  assert.match(open,/mutatingGet&&\(productionWritesEnabled/);
});

test('Only contact creation is public; contact deletion and status updates require signed admin',()=>{
 const s=read('localBulk127Contacts.ts');
 assert.match(s,/req\.method==='POST'&&new URL\(req\.url\)\.pathname==='\/v2\/api\/contacts'/);
 assert.match(s,/productionPublicWriteGate\(req\):productionAdminWriteGate\(req\)/);
});
test('Profile uploads have a safe fallback when production storage is not configured',()=>{
 const s=read('localBulk183UsersProfile.ts');
 assert.match(s,/SOURCEINDIA_UPLOAD_ROOT\?\?''/);
});

test('Sub Admin verifies the configured live DB identity when release writes are opt-in',()=>{
 const s=read('localBulk150SubAdmin.ts');
 assert.match(s,/identity\[0\]\?\.name!==\(productionWritesEnabled\(\)\?process\.env\.DB_NAME/);
});

test('Page write guard has valid boolean return and preserves caller admin + origin checks',()=>{
 const s=read('localBulk167PagesWrite.ts');
 assert.match(s,/function\s+bulk167QaGate\s*\(\s*\)\s*\{\s*if\s*\(\s*productionWritesEnabled\(\)\s*\)\s*return\s+true\s*;/);
 assert.doesNotMatch(s,/bulk167QaGate\s*\(\s*\)\s*\{\s*if\s*\(\s*productionWritesEnabled\(\)\s*\)\s*return\s+productionAdminWriteGate\(req\)/);
 assert.match(s,/authorizedAdminFaq\(req\)/);
 assert.match(s,/adminFaqSameOrigin\(req\)/);
});
test('Bulk107 never returns boolean from SQL generator',()=>{
 const s=read('localBulk107Writes.ts');
 assert.match(s,/bulk107WriteEnabled\s*=\s*\(\s*\)\s*=>\s*productionWritesEnabled\(\)\s*\|\|/);
 const body=s.split('export function bulk107Sql(')[1].split('async function jsonBody')[0];
 assert.doesNotMatch(body,/if\s*\(productionWritesEnabled\(\)\)return true/);
 assert.match(s,/authorizedAdminFaq\(req\)/);
});

test('Item subcategory production gate binds its declared NextRequest parameter',()=>{
 const source=read('localBulk161ItemSubcategory.ts');
 const match=source.match(/export function qaGate\s*\(\s*(\w+)\s*:\s*NextRequest[^)]*\)[^{]*\{([\s\S]*?)\n?export async function create/);
 assert.ok(match,'item subcategory qaGate must exist');
 assert.equal(match[1],'r','gate request parameter changed unexpectedly; revisit gate call');
 assert.match(match[2],/productionAdminWriteGate\(r\)/);
 assert.doesNotMatch(match[2],/productionAdminWriteGate\(req\)/);
});
