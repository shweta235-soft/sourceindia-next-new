import { createRequire } from "node:module";
import path from "node:path";
import { insist } from "./auth.mjs";

const expectedRedirects = new Map([
  ["/privacy_policy", "/privacy-policy"],
  ["/terms_conditions", "/terms-conditions"],
]);

function normalPath(value) {
  return value === "/" ? value : value.replace(/\/+$/, "");
}

export async function browserLogin(ctx, origin, role, password) {
  const page = await ctx.newPage();
  try {
    const admin = role === "admin";
    await page.goto(origin + (admin ? "/admin/login" : "/login"), {
      waitUntil: "networkidle",
      timeout: 45000,
    });
    await page.locator(admin ? "#inputEmailAddress" : "#login-email").fill(role + "@qa.invalid");
    await page.locator(admin ? "#inputChoosePassword" : "input[type=password]").fill(password);
    const accountLoginResponse = admin
      ? null
      : page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/v2/api/signup/login" &&
          response.request().method() === "POST",
        { timeout: 30000 },
      );
    await page.locator(admin ? "button[type=submit]" : "form button.btn-primary").first().click();
    if (admin) {
      await page.waitForURL((url) => url.pathname === "/admin/dashboard", { timeout: 45000 });
    } else {
      let response;
      try {
        response = await accountLoginResponse;
      } catch {
        throw Error("Account login request was not observed; current route " + new URL(page.url()).pathname);
      }
      insist(response.status() === 200, "Account login API HTTP " + response.status());
      await page.waitForFunction(() => window.location.pathname === "/dashboard", null, { timeout: 30000 });
    }

    if (admin) {
      const cookies = await ctx.cookies(origin + "/admin");
      insist(
        cookies.some((cookie) => cookie.name === "si_admin_session" && cookie.value),
        "Browser login did not set signed session cookie",
      );
    } else {
      await page.waitForFunction(
        () => Boolean(localStorage.getItem("user_token")),
        null,
        { timeout: 15000 },
      );
      await page.locator("#account-sidebar").waitFor({ state: "visible", timeout: 30000 });
      const profile = await page.evaluate(async () => {
        const token = localStorage.getItem("user_token");
        if (!token) return { status: 0, email: "" };
        const response = await fetch("/v2/api/signup/profile", {
          headers: { Authorization: "Bearer " + token },
          cache: "no-store",
        });
        let body = {};
        try {
          body = await response.json();
        } catch {}
        return {
          status: response.status,
          email: String(body?.user?.email ?? "").toLowerCase(),
        };
      });
      insist(profile.status === 200, "Account token could not load the authenticated profile");
      insist(profile.email === role + "@qa.invalid", "Browser login resolved to the wrong account");
    }
  } finally {
    await page.close().catch(() => {});
  }
}

export function pageUrl(url, fixtures) {
  const map = {
    sellerId: fixtures.seller,
    buyerId: fixtures.buyer,
    userId: fixtures.seller,
    ticketId: fixtures.ticket,
    newsletterId: fixtures.newsletter,
    emailId: fixtures.email,
    mailCode: fixtures.mailCode,
    productId: fixtures.product,
    enquiry_number: fixtures.enquiryNumber,
    number: fixtures.ticketNumber,
    id: fixtures.openEnquiry,
    subslug: fixtures.subSlug,
    itemSlug: fixtures.itemCategorySlug,
  };
  if (url.startsWith("/products/")) map.slug = fixtures.productSlug;
  else if (url.startsWith("/companies/")) map.slug = fixtures.companySlug;
  else if (url.startsWith("/items/")) map.slug = fixtures.subSlug;
  else map.slug = fixtures.categorySlug;

  let unknown = false;
  const result = url.replace(/\[([^\]]+)\]/g, (_, key) => {
    if (map[key] === undefined) {
      unknown = true;
      return "";
    }
    return encodeURIComponent(String(map[key]));
  });
  return unknown ? null : result;
}

function controlledInputWarning(message) {
  return /a component is changing an (uncontrolled|controlled) input to be (controlled|uncontrolled)/i.test(message);
}

async function verifySellerExport(page) {
  const email = "seller@qa.invalid";
  const card = page.getByRole("region", { name: "Seller Filter", exact: true });
  await card.getByRole("combobox", { name: "Email", exact: true }).fill(email);
  await card.getByRole("option", { name: email, exact: true }).click();
  const [response, download] = await Promise.all([
    page.waitForResponse((r) => {
      const url = new URL(r.url());
      return url.pathname === "/admin/report-data" && url.searchParams.get("action") === "export"
        && url.searchParams.get("kind") === "seller" && url.searchParams.get("email") === email;
    }),
    page.waitForEvent("download"),
    card.locator('button[type="submit"]').click(),
  ]);
  try {
    insist(response.ok(), "Seller export HTTP " + response.status());
    const rows = await response.json();
    insist(rows.length === 1 && rows[0].email === email, "Seller export filter returned incorrect rows");
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const workbook = Buffer.concat(chunks);
    // The app writes uncompressed XLSX entries, so worksheet XML is readable here.
    insist(download.suggestedFilename() === "Seller.xlsx" && workbook.readUInt32LE(0) === 0x04034b50
      && workbook.includes("xl/worksheets/sheet1.xml") && workbook.includes(email)
      && !workbook.includes("buyer@qa.invalid"), "Seller workbook contents differ from filtered response");
  } finally {
    await download.delete();
  }
  await card.getByRole("button", { name: "Clear", exact: true }).click();
  await card.getByText(email, { exact: true }).waitFor({ state: "hidden" });
}

export async function testRoutes(sandbox, inventory, results, log, signal, root) {
  const require = createRequire(path.join(root, "package.json"));
  let playwright;
  try {
    playwright = require("playwright");
  } catch {
    try {
      playwright = require("@playwright/test");
    } catch {
      throw Error("Playwright not installed. Install npm install --no-save playwright and npx playwright install chromium once.");
    }
  }

  let browser;
  try {
    browser = await playwright.chromium.launch({ headless: true });
  } catch {
    try {
      browser = await playwright.chromium.launch({ channel: "msedge", headless: true });
    } catch {
      throw Error("No Playwright Chromium or Microsoft Edge available");
    }
  }

  const contexts = {};
  const authErrors = {};
  try {
    for (const role of ["anonymous", "admin", "buyer", "seller"]) {
      const context = await browser.newContext({ serviceWorkers: "block" });
      contexts[role] = context;
      await context.route("**/*", (route) => {
        const requestUrl = route.request().url();
        return requestUrl.startsWith(sandbox.origin + "/") ||
          requestUrl.startsWith("data:") ||
          requestUrl.startsWith("blob:")
          ? route.continue()
          : route.abort("blockedbyclient");
      });
      if (role === "anonymous") continue;
      try {
        await browserLogin(context, sandbox.origin, role, sandbox.pass);
        log(role + " browser login passed");
      } catch (error) {
        authErrors[role] = String(error.message).slice(0, 250);
        log(role + " authentication blocked: " + authErrors[role]);
      }
    }

    for (const item of inventory) {
      if (signal?.aborted) throw Error("Cancelled");
      const url = pageUrl(item.url, sandbox.fixtures);
      if (!url) {
        results.set(item.key, { status: "BLOCKED", detail: "Dynamic route fixture not defined" });
        continue;
      }
      const cases = [];
      const roles = item.roles[0] === "anonymous" ? item.roles : [...item.roles, "anonymous"];
      for (const role of roles) {
        if (authErrors[role]) {
          cases.push({ role, status: "BLOCKED", detail: authErrors[role] });
          continue;
        }

        log(role + " " + url);
        const page = await contexts[role].newPage();
        const errors = [];
        const warnings = [];
        const network = [];
        const requestFailures = [];
        page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 160)));
        page.on("console", (message) => {
          if (message.type() !== "error" || /Failed to load resource|favicon|ERR_BLOCKED_BY_CLIENT/i.test(message.text())) return;
          const text = message.text().slice(0, 160);
          if (controlledInputWarning(text)) warnings.push(text);
          else errors.push(text);
        });
        page.on("requestfailed", (request) => {
          if (
            request.url().startsWith(sandbox.origin + "/") &&
            ["document", "fetch", "xhr"].includes(request.resourceType()) &&
            !/ERR_ABORTED/i.test(request.failure()?.errorText ?? "")
          ) {
            requestFailures.push({ url: new URL(request.url()).pathname, error: request.failure()?.errorText });
          }
        });
        page.on("response", (response) => {
          if (
            response.url().startsWith(sandbox.origin + "/") &&
            response.status() >= 400 &&
            ["document", "fetch", "xhr"].includes(response.request().resourceType())
          ) {
            network.push({ url: new URL(response.url()).pathname, status: response.status() });
          }
        });

        try {
          const sellerLead = role === "seller" && item.url === "/lead-detail/[enquiry_number]";
          const sellerOpen = role === "seller" && item.url === "/open-enquiry/[id]";
          const visit = url + (sellerLead ? "?received=1" : sellerOpen ? "?type=1" : "");
          const response = await page.goto(sandbox.origin + visit, {
            waitUntil: "domcontentloaded",
            timeout: 60000,
          });
          insist(Boolean(response) && response.status() < 400, "Document HTTP " + response?.status());

          const expectedGuest = role === "anonymous" && item.roles[0] !== "anonymous";
          if (expectedGuest) {
            const destination = item.url.startsWith("/admin") ? "/admin/login" : "/login";
            await page.waitForURL((current) => current.pathname === destination, { timeout: 30000 });
          } else if (role === "admin" && item.url === "/admin") {
            await page.waitForURL((current) => current.pathname === "/admin/dashboard", { timeout: 30000 });
          } else {
            await page.locator("body").waitFor({ state: "visible", timeout: 20000 });
            if (role === "buyer" || role === "seller") {
              await page.locator("#account-sidebar").waitFor({ state: "visible", timeout: 30000 });
            }
            await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
            const finalPath = normalPath(new URL(page.url()).pathname);
            const requestedPath = normalPath(url);
            const expectedPath = expectedRedirects.get(item.url) ?? requestedPath;
            insist(finalPath === normalPath(expectedPath), "Unexpected redirect to " + finalPath);
            const text = await page.locator("body").innerText();
            insist(
              text.trim().length > 20 && !/Application error:|Internal Server Error|Your profile could not be loaded|404\s+This page could not be found/i.test(text),
              "Broken or empty page",
            );
            if (role === "admin" && item.url === "/admin/reports") await verifySellerExport(page);
            if (sellerLead) await page.getByText("QA enquiry", {exact:true}).first().waitFor({state:"visible"});
            if (item.url === "/open-enquiry/[id]") {
              await page.getByRole("heading", {name:sandbox.key+" Open enquiry", exact:true}).waitFor({state:"visible"});
              if (sellerOpen) {
                const token = await page.evaluate(() => localStorage.getItem("user_token"));
                const denied = await contexts[role].request.get(
                  sandbox.origin+"/api/account/enquiry-directory?view=detail&scope=mine&id="+sandbox.fixtures.openEnquiry,
                  {headers:{Authorization:"Bearer "+token},maxRedirects:0},
                );
                insist(denied.status()===404,"Seller must not own the buyer enquiry");
              }
            }
            insist(!errors.length, "Browser error: " + errors[0]);
            insist(!network.length, "Local network errors: " + network.slice(0, 3).map((entry) => entry.status + " " + entry.url).join(", "));
            insist(!requestFailures.length, "Local request failure: " + requestFailures[0]?.url);
          }

          if (expectedGuest || (role === "admin" && item.url === "/admin")) {
            await page.locator("body").waitFor({ state: "visible", timeout: 20000 });
            insist(!errors.length, "Browser error during redirect: " + errors[0]);
          }
          cases.push({
            role,
            status: "PASS",
            workflows: role === "admin" && item.url === "/admin/reports"
              ? ["Select seller email, export filtered workbook, verify contents and clear filter"]
              : sellerLead ? ["Verified received lead description"]
              : sellerOpen ? ["Verified shared enquiry title and HTTP 404 in seller's own list"]
              : item.url === "/open-enquiry/[id]" && role === "buyer" ? ["Verified own enquiry title"] : [],
            final: normalPath(new URL(page.url()).pathname),
            errors,
            warnings,
            network,
            requestFailures,
          });
        } catch (error) {
          cases.push({
            role,
            status: "FAIL",
            detail: String(error.message).slice(0, 250),
            errors,
            warnings,
            network,
            requestFailures,
          });
        } finally {
          await page.close().catch(() => {});
        }
      }

      const hasFail = cases.some((testCase) => testCase.status === "FAIL");
      const hasBlocked = cases.some((testCase) => testCase.status === "BLOCKED");
      results.set(item.key, {
        status: hasFail ? "FAIL" : hasBlocked ? "BLOCKED" : "PASS",
        detail: hasFail
          ? "One or more role/page assertions failed"
          : hasBlocked
            ? "One or more required login roles could not be tested"
            : "Page and role checks passed",
        cases,
      });
    }

    return {
      browserLogin: {
        admin: authErrors.admin ? "BLOCKED" : "PASS",
        buyer: authErrors.buyer ? "BLOCKED" : "PASS",
        seller: authErrors.seller ? "BLOCKED" : "PASS",
      },
      errors: Object.entries(authErrors).map(([role, error]) => role + ": " + error),
      workflowVariantsVerified: false,
    };
  } finally {
    await browser.close().catch(() => {});
  }
}
