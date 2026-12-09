import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, "..");
const read = (p) => readFileSync(resolve(root, p), "utf8");
const components = ["AdminEnquiryList", "AdminEnquiryDetail", "AdminMailHistoryDetails", "AdminMenuSettings", "AdminSettings", "AdminSubmissionList"];
test("All six components have explicit action handlers rather than unconditional disabled action buttons", () => {
  for (const name of components) {
    const source = read(`src/components/admin/${name}.tsx`);
    assert.match(source, /adminBulk260Mutation/);
    assert.doesNotMatch(source, /<button[^>]*\sdisabled(?:\s|>)/);
  }
});
test("Native endpoint route files and HTTP verbs exist", () => {
  const cases = [
    ["enquiries/[enquiry_number]/account_status", "PATCH"],
    ["enquiries/[enquiry_number]/delete_status", "PATCH"],
    ["enquiries/delete-selected", "DELETE"],
    ["open_enquiries/[id]/delete_status", "PATCH"],
    ["seller_mail_histories/[id]/resend", "POST"],
    ["seller_mail_histories/bulk-resend-failed/[mailCode]", "POST"],
    ["front_menu", "POST"], ["front_menu/[id]", "PUT"], ["front_menu/[id]", "DELETE"],
    ["shortcut/shortcut_menus", "POST"], ["shortcut/shortcut_menus/[id]", "PUT"],
    ["shortcut/shortcut_menus/[id]", "DELETE"],
    ["settings/site", "PUT"], ["settings/home", "PUT"],
    ["contacts/[id]/delete_status", "PATCH"], ["contacts/delete-selected", "DELETE"],
    ["registrations/[id]/delete_status", "PATCH"], ["registrations/delete-selected", "DELETE"],
    ["membership_plan/[id]/status", "PATCH"], ["membership_plan/[id]/delete_status", "PATCH"],
    ["membership_plan/delete-selected", "DELETE"],
  ];
  for (const [route, method] of cases) {
    const path = `src/app/v2/api/${route}/route.ts`;
    assert.ok(existsSync(resolve(root,path)), `${path} missing`);
    assert.match(read(path), new RegExp(`export (?:async )?function ${method}\\b`));
  }
});
test("Write helper propagates API errors rather than faking success", () => {
  const s = read("src/lib/adminBulk260Actions.ts");
  assert.match(s, /!response\.ok/);
  assert.match(s, /throw new Error/);
  assert.match(s, /credentials: "same-origin"/);
});
test("CKEditor model listener uses local typed narrowing (TS2339 regression)", () => {
  const source = read("src/components/admin/LegalDescriptionEditor.tsx");
  assert.doesNotMatch(source, /editor\.model\.document\.on/);
  assert.match(source, /const dataDocument = \(editor as unknown as/);
  assert.match(source, /dataDocument\.on\("change:data"/);
  assert.match(source, /onChangeRef\.current\?\.\(editor\.getData\(\)\)/);
});
test("Lead restore supports is_delete=0 via existing authenticated route", () => {
  assert.match(read("src/components/admin/AdminEnquiryList.tsx"), /is_delete: 0/);
  const source = read("src/lib/localBulk181EnquiriesWrites.ts");
  assert.match(source, /async function restoreDeleted/);
  assert.match(source, /body.is_delete===0\?await restoreDeleted/);
  assert.match(source, /gate\(req,action\)/);
});
