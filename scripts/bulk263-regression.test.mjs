import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const source = file => readFileSync(file, "utf8");

test("draft products allow is_approve=0 and explicit getDeleted booleans", () => {
  const s = source("src/lib/localBulk188Products.ts");
  assert.match(s, /key === ["']is_approve["']|key==='is_approve'/);
  assert.match(s, /raw === ["']0["']|raw==='0'/);
  assert.match(s, /Invalid getDeleted/);
});
test("private company dropdown retains legacy is_approve=2 semantics", () => {
  const route = source("src/app/admin/product-company-options/route.ts");
  assert.match(route,/readAdminSession/);
  assert.match(route,/u\.is_approve=1/);
  assert.match(route,/\?=2 OR/);
  assert.match(source("src/components/admin/AdminProductList.tsx"),/endpoint="\/admin\/product-company-options\?is_approve=2"/);
  assert.match(source("src/components/admin/ProductFields.tsx"),/endpoint\.startsWith\("\/admin\/"\)/);
});
test("ticket and category native writes use scoped Admin bridge", () => {
  const route = source("src/app/admin/native-write/route.ts");
  assert.match(route,/readAdminSession\(signedCookie\)/);
  assert.match(route,/adminFaqSameOrigin\(request\)/);
  assert.match(route,/safeResources\.has/);
  assert.match(route,/headers.*cookie|"cookie":/);
  assert.match(route,/X-SourceIndia-Write-Adapter/);
  assert.match(source("src/lib/adminBulk259Crud.ts"),/\/admin\/native-write\?path=/);
  assert.match(source("src/lib/adminBulk260Actions.ts"),/\/admin\/native-write\?path=/);
});
test("shared client fetch routes only Admin native writes, not public or account", () => {
  const s = source("src/lib/lifecycleFetch.ts");
  assert.match(s,/window\.location\.pathname\.startsWith\("\/admin"\)/);
  assert.match(s,/url\.pathname\.startsWith\("\/v2\/api\/"\)/);
  assert.match(s,/adminNativeWriteResources\.has\(resource\)/);
  assert.match(s,/credentials: "same-origin"/);
  assert.match(s,/includes\(method\)/);
});
test("source-wide audit generator exists", () => {
  assert.ok(existsSync("scripts/bulk263-audit-client-calls.mjs"));
  assert.match(source("scripts/bulk263-audit-client-calls.mjs"),/src\/components/);
  assert.match(source("scripts/bulk263-audit-client-calls.mjs"),/src\/app/);
});
