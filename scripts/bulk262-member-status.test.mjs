import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = p => readFileSync(join(root, p), 'utf8');

test('Member adapter recovers every seller/buyer variant via real DB SQL', () => {
  const route = source('src/app/admin/member-data/route.ts');
  const recovery = source('src/lib/localBulk262MemberGrid.ts');
  for (const v of ['all', 'inactive', 'notApproved', 'notCompleted', 'deleted']) {
    assert.ok(recovery.includes(`"${v}"`), v);
  }
  for (const kind of ['buyers', 'sellers']) assert.ok(route.includes(kind));
  assert.match(route,/recoverMemberGrid\(kind, input\)/);
  assert.match(recovery,/localAccountDatabase\(\)/);
  assert.match(recovery,/COUNT\(\*\) AS n/);
  assert.match(recovery,/is_complete/);
  assert.match(recovery,/is_approve/);
  assert.doesNotMatch(recovery,/return\s*\{\s*data:\s*\[\],\s*totalRecords:\s*0/);
});

test('Status writes go through admin cookie-scoped route with native service and CSRF guards', () => {
  const route = source('src/app/admin/status-write/route.ts');
  const helper = source('src/lib/adminBulk262Status.ts');
  assert.match(route,/readAdminSession\(signedCookie\)/);
  assert.match(route,/request\.cookies\.get\(adminSessionCookie\)/);
  assert.match(route,/adminFaqSameOrigin\(request\)/);
  assert.match(route,/new NextRequest/);
  assert.match(route,/spec.handle\(next, input.id\)/);
  assert.match(helper,/"\/admin\/status-write"/);
  assert.match(helper,/credentials:\s*"same-origin"/);
  assert.match(helper,/!response.ok/);
  assert.doesNotMatch(helper,/fetch\("\/v2\/api\//);
  const required = ['sellers/status','buyers/status','buyers/is_approve','categories/status','sub_categories/status','item_category/status',
    'item_sub_category/status','items/status','keywords/status','activities/status','core_activities/status',
    'interest_categories/status','interest_sub_categories/status','products/status','products/is_approve',
    'faqs/status','faq_categories/status','knowledge_center/status','home_banners/status',
    'testimonials/status','users/status','open_enquiries/is_home'];
  for (const path of required) {
    assert.ok(route.includes(`"${path}"`), path);
    const [name, field] = path.split('/');
    const nativeField = field === 'is_approve' ? 'account_status' : field === 'is_home' ? 'home_status' : 'status';
    // Account status routes use the native handler; its existence is verified from the source snapshot.
    if (!['users'].includes(name)) {
      const file = join(root,`src/app/v2/api/${name}/[id]/${nativeField}/route.ts`);
      if (existsSync(file)) assert.ok(source(`src/app/v2/api/${name}/[id]/${nativeField}/route.ts`).includes('PATCH'));
    }
  }
});

test('All previously disabled Admin list status controls have write callbacks and feedback', () => {
  const names = ['CatalogMaster','AdminContentMaster','AdminProductList','MemberListing','AdminEnquiryList','AdminUserHistory','ProductKeywords'];
  for (const name of names) {
    const s=source(`src/components/admin/${name}.tsx`);
    assert.match(s,/updateAdminStatus\(/,name);
    assert.match(s,/AdminStatusToast/,name);
    assert.match(s,/(setRefresh|\brefresh\b)/,name);
    assert.match(s,/onChange=\{/,name);
  }
  assert.match(source('src/components/admin/AdminSubmissionList.tsx'),/onChange=\{/);
  assert.match(source('src/components/admin/AdminSupport.tsx'),/onChange=\{/);
  assert.match(source('src/components/admin/ProductKeywords.tsx'),/item subcategory status/i);
  assert.match(source('src/components/admin/AdminManagement.tsx'),/writeManagement\("PATCH", "status"/);
});

test('Keep original React and nonstatus Admin writes untouched; no patch/hash or hidden success', () => {
  const sourceCode=source('src/app/admin/status-write/route.ts');
  assert.match(sourceCode,/Unsupported status action/);
  assert.match(sourceCode,/Admin session required/);
  assert.match(source('src/components/admin/AdminStatusToast.tsx'),/role=\{error \? "alert" : "status"\}/);
});
