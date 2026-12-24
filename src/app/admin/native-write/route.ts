/** BULK263 Admin-only mutation bridge: the si_admin_session cookie is Path=/admin.
 * Read the existing signed cookie at /admin, and forward it ONLY to allowlisted
 * native Next.js write routes. Do not broaden cookie scope or weaken native gates.
 */
import { NextRequest } from "next/server";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { adminFaqSameOrigin } from "@/lib/localAdminFaqAuth";

export const runtime = "nodejs";
const safeResources = new Set([
  "tickets", "ticket_categories", "products", "categories", "sub_categories",
  "item_category", "item_sub_category", "items", "keywords", "faq_categories", "faqs",
  "home_banners", "front_menu", "settings", "seo_pages", "emails", "seller_mail_histories",
  "users", "sellers", "buyers", "open_enquiries", "enquiries", "core_activities",
  "activities", "registrations", "membership_plan", "interest_categories",
  "interest_sub_categories", "testimonials", "roles", "sub_admin", "shortcut",
  "knowledge_center", "applications", "contacts", "newsletters", "newsletter_histories",
]);
const json = (message: string, status: number) => Response.json({ message }, {
  status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
});

async function forwardAdminWrite(request: NextRequest): Promise<Response> {
  const signedCookie = request.cookies.get(adminSessionCookie)?.value;
  if (!readAdminSession(signedCookie)) return json("Signed admin session required for write", 401);
  if (!adminFaqSameOrigin(request)) return json("Same-origin Admin request required", 403);
  const raw = request.nextUrl.searchParams.get("path");
  if (!raw || raw.length > 350 || raw.includes("\\") || raw.includes("#") || raw.includes("..") || raw.startsWith("//") || /%2f|%5c|%2e/i.test(raw)) {
    return json("Invalid native write target", 400);
  }
  const path = raw.replace(/^\/?v2\/api\//, "").replace(/^\/+/, "");
  const target = new URL(`/v2/api/${path}`, request.url);
  const match = /^\/v2\/api\/([a-z_]+)(?:\/[a-zA-Z0-9_-]+)*\/?$/.exec(target.pathname);
  if (!match || !safeResources.has(match[1]) || target.origin !== new URL(request.url).origin) {
    return json("Native write target not authorized", 403);
  }
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (!Number.isFinite(declaredLength) || declaredLength > 16 * 1024 * 1024) return json("Request too large", 413);
  let body: ArrayBuffer;
  try { body = await request.arrayBuffer(); } catch { return json("Invalid write request body", 400); }
  if (body.byteLength > 16 * 1024 * 1024) return json("Request too large", 413);
  const headers = new Headers({
    "cookie": `${adminSessionCookie}=${signedCookie}`,
    "origin": new URL(request.url).origin,
    "accept": request.headers.get("accept") || "application/json",
    "sec-fetch-site": "same-origin",
  });
  // The QA-only settings gate requires a bearer token. Keep it server-side and
  // attach it only when every isolated local QA condition is explicitly met.
  if (match[1] === "settings") {
    const env = process.env;
    const dbName = env.DB_NAME ?? "";
    const dbHost = (env.DB_HOST ?? "").toLowerCase();
    const qaToken = env.SOURCEINDIA_SETTINGS_QA_TOKEN ?? "";
    const isolatedQa = env.NODE_ENV !== "production"
      && env.SOURCEINDIA_SETTINGS_QA_WRITES_ENABLED === "1"
      && /(?:^|[-_])(qa|test|sandbox)(?:[-_]|$)/i.test(dbName)
      && env.SOURCEINDIA_SETTINGS_QA_DB_NAME === dbName
      && ["localhost", "127.0.0.1", "::1"].includes(dbHost)
      && Buffer.byteLength(qaToken) >= 32;
    if (isolatedQa) headers.set("authorization", `Bearer ${qaToken}`);
  }
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  // The target route still validates the write gate, fields, permissions and DB.
  // No Authorization bearer, user-controlled Cookie, or arbitrary external URL is forwarded.
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method, headers,
      body: body.byteLength ? body : undefined,
      cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(45000),
    });
  } catch {
    return json("Native write endpoint unavailable", 502);
  }
  const output = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "X-SourceIndia-Write-Adapter": "bulk263",
  });
  const responseType = upstream.headers.get("content-type");
  if (responseType) output.set("content-type", responseType);
  // Never relay Set-Cookie or redirect locations from an internal mutation.
  if (upstream.status >= 300 && upstream.status < 400) return json("Unexpected native redirect", 502);
  return new Response(upstream.body, { status: upstream.status, headers: output });
}

export const POST = forwardAdminWrite;
export const PUT = forwardAdminWrite;
export const PATCH = forwardAdminWrite;
export const DELETE = forwardAdminWrite;
