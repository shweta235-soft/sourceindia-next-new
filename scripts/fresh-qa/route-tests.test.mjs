import test from "node:test";
import assert from "node:assert/strict";
import { browserLogin, pageUrl } from "./route-tests.mjs";

const fixtures = {
  seller: 11,
  buyer: 12,
  ticket: "QA-TICKET",
  newsletter: 13,
  email: 14,
  mailCode: "QA-MAIL",
  product: 15,
  enquiryNumber: "QA-ENQUIRY",
  ticketNumber: "QA-123",
  openEnquiry: 16,
  categorySlug: "qa-category",
  subSlug: "qa-subcategory",
  itemCategorySlug: "qa-item-category",
  itemSlug: "qa-item",
  productSlug: "qa-product",
  companySlug: "qa-company",
};

test("nested category route uses the item-category slug", () => {
  assert.equal(
    pageUrl("/categories/[slug]/[subslug]/[itemSlug]", fixtures),
    "/categories/qa-category/qa-subcategory/qa-item-category",
  );
});

test("item route uses the subcategory slug", () => {
  assert.equal(pageUrl("/items/[slug]", fixtures), "/items/qa-subcategory");
});

test("unsupported dynamic route fixtures stay blocked", () => {
  assert.equal(pageUrl("/unknown/[missingId]", fixtures), null);
});

test("account browser login verifies the API response and resulting profile", async () => {
  const observed = [];
  const response = {
    url: () => "http://localhost:3051/v2/api/signup/login",
    request: () => ({ method: () => "POST" }),
    status: () => 200,
  };
  const page = {
    goto: async (url) => observed.push(url),
    locator: (selector) => ({
      fill: async (value) => observed.push([selector, value]),
      first: () => ({ click: async () => observed.push("submit") }),
      waitFor: async () => observed.push(selector + " visible"),
    }),
    waitForResponse: async (predicate) => {
      assert.equal(predicate(response), true);
      return response;
    },
    waitForFunction: async () => observed.push("browser state verified"),
    evaluate: async () => ({ status: 200, email: "buyer@qa.invalid" }),
    close: async () => observed.push("closed"),
  };
  await browserLogin({ newPage: async () => page }, "http://localhost:3051", "buyer", "dummy");
  assert.deepEqual(observed, [
    "http://localhost:3051/login",
    ["#login-email", "buyer@qa.invalid"],
    ["input[type=password]", "dummy"],
    "submit",
    "browser state verified",
    "browser state verified",
    "#account-sidebar visible",
    "closed",
  ]);
});
