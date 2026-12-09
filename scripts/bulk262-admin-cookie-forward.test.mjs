import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const route = readFileSync("src/app/admin/status-write/route.ts", "utf8");
const helper = readFileSync("src/lib/adminBulk262Status.ts", "utf8");
test("Admin session is validated before constructing status write", () => {
  assert.match(route, /readAdminSession\(signedCookie\)/);
  assert.match(route, /request\.cookies\.get\(adminSessionCookie\)/);
});
test("Validated HttpOnly cookie explicitly propagates to internal native NextRequest", () => {
  assert.match(route, /headers\.set\("cookie", `\$\{adminSessionCookie\}=\$\{signedCookie\}`\)/);
  assert.match(route, /new NextRequest\(/);
  assert.doesNotMatch(route, /localStorage|sessionStorage|Authorization.*input/);
});
test("Status proxy retains same-origin enforcement and native handler gates", () => {
  assert.match(route, /adminFaqSameOrigin\(request\)/);
  assert.match(route, /await spec\.handle\(next, input\.id\)/);
  assert.match(route, /X-SourceIndia-Status-Adapter/);
});
test("Client continues using /admin cookie-scoped mutation route", () => {
  assert.match(helper, /\"\/admin\/status-write\"/);
  assert.match(helper, /credentials: "same-origin"/);
});
test("Optional native status responses are typed and fail closed", () => {
  assert.match(route, /type Action = .*Promise<Response \| undefined>/);
  assert.match(route, /if \(!result\) return answer\("Native status service returned no response\.", 503\)/);
  assert.match(route, /const responseHeaders = new Headers\(result\.headers\)/);
});
