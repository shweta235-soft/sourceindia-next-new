import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const get = (path) => readFileSync(join(process.cwd(), path), "utf8");
const router = get("src/lib/localBulk224NativeAdminGet.ts");
const page = get("src/app/admin/(protected)/dashboard/page.tsx");
const gateway = get("src/app/admin/dashboard-native-data/route.ts");
const helper = get("src/lib/adminDashboardFetch.ts");

test("BULK236: all three existing native count routes are registered once", () => {
  for (const resource of ["item_category/count", "item_sub_category/count", "items/count"]) {
    const regex = `new RegExp("^${resource}$")`;
    const mod = `@/app/v2/api/${resource}/route`;
    assert.equal(router.split(regex).length - 1, 1, `route ${resource} registered exactly once`);
    assert.ok(router.includes(mod), `route ${resource} imports native handler`);
    assert.ok(gateway.includes(`'${resource}'`), `dashboard allowlist includes ${resource}`);
  }
});
test("BULK236: Items card reads items field, not non-existent total", () => {
  assert.ok(page.includes('{label:"Items",source:"items",field:"items",href:"/admin/new_items"}'));
  assert.ok(!page.includes('{label:"Items",source:"items",field:"total",href:"/admin/new_items"}'));
});
test("BULK236: item category cards still use count total field", () => {
  assert.ok(page.includes('{label:"Item Category",source:"itemCategories",field:"total",href:"/admin/item_category"}'));
  assert.ok(page.includes('{label:"Item Sub Category",source:"itemSubCategories",field:"total",href:"/admin/item_sub_category"}'));
});
test("BULK236: signed admin-only browser cookie path remains enforced", () => {
  assert.ok(gateway.includes("readAdminSession("));
  assert.ok(gateway.includes("nativeAdminGet(request,nativePath"));
  assert.ok(helper.includes("'/admin/dashboard-native-data'"));
  assert.ok(helper.includes("credentials:'same-origin'"));
  assert.ok(router.includes("if(!readAdminSession("));
  assert.ok(router.includes("if(!route)return deny(503,'Native GET endpoint not registered')"));
});