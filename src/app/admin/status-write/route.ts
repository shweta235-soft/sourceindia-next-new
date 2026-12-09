/** BULK262: cookie-scoped native status proxy. All writes preserve original native service gates. */
import { NextRequest } from "next/server";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { adminFaqSameOrigin } from "@/lib/localAdminFaqAuth";
import { bulk170SellerWrite } from "@/lib/localBulk170Sellers";
import { bulk171SellerWrite } from "@/lib/localBulk171Sellers";
import { bulk168Write } from "@/lib/localBulk168Buyers";
import { categoryPatch } from "@/lib/localBulk174Categories";
import { patchSubCategory } from "@/lib/localBulk152SubCategories";
import { changeStatus as changeItemCategoryStatus } from "@/lib/localBulk158ItemCategoryWrites";
import { patchStatus as changeItemSubcategoryStatus } from "@/lib/localBulk162ItemSubcategoryWrites";
import { patchItem } from "@/lib/localBulk160ItemsWrites";
import { updateSubcategoryStatus as updateKeywordStatus } from "@/lib/localBulk164Keywords";
import { updateInterestCategoryStatus } from "@/lib/localBulk143InterestCategories";
import { updateInterestSubcategoryStatus } from "@/lib/localBulk144InterestSubcategories";
import { activityStatus } from "@/lib/localBulk190ActivityWrites";
import { patchCore } from "@/lib/localBulk191CoreActivityWrites";
import { patchApplications } from "@/lib/localBulk126Applications";
import { faqStatus } from "@/lib/localBulk190FaqWrites";
import { patchFaqCategoryStatus } from "@/lib/localBulk153FaqCategoryWrites";
import { statusKnowledge } from "@/lib/localBulk125KnowledgeCenter";
import { testimonialStatus } from "@/lib/localBulk177TestimonialsFiles";
import { bannerToggle } from "@/lib/localBulk138HomeBanners";
import { productStatus, productApproval } from "@/lib/localBulk189ProductWrites";
import { bulk184UserPatch } from "@/lib/localBulk184Users";
import { bulk179OpenWrite } from "@/lib/localBulk179OpenEnquiryWrites";
import { bulk181Write } from "@/lib/localBulk181EnquiriesWrites";
import { membershipPlanToggle } from "@/lib/localBulk141MembershipPlans";
import { statusCategory } from "@/lib/localBulk124TicketCategories";
import { nativeTicketWrite } from "@/lib/localBulk122TicketNative";

export const runtime = "nodejs";
const answer = (message: string, status: number) => Response.json({ message }, { status, headers: { "Cache-Control": "private, no-store" } });
type Field = "status" | "is_approve" | "is_seller" | "top_category" | "is_home";
type Action = (request: NextRequest, id: string) => Promise<Response | undefined>;
const actions: Record<string, { field: Field; endpoint: string; handle: Action }> = {
  "sellers/status": { field: "status", endpoint: "sellers", handle: (r, id) => bulk170SellerWrite(r, "status", id) },
  "sellers/is_approve": { field: "is_approve", endpoint: "sellers", handle: (r, id) => bulk171SellerWrite(r, "account_status", id) },
  "buyers/status": { field: "status", endpoint: "buyers", handle: (r, id) => bulk168Write(r, "status", id) },
  "buyers/is_approve": { field: "is_approve", endpoint: "buyers", handle: (r, id) => bulk168Write(r, "account_status", id) },
  "buyers/is_seller": { field: "is_seller", endpoint: "buyers", handle: (r, id) => bulk168Write(r, "seller_status", id) },
  "categories/status": { field: "status", endpoint: "categories", handle: (r, id) => categoryPatch(r, id, "status") },
  "categories/top_category": { field: "top_category", endpoint: "categories", handle: (r, id) => categoryPatch(r, id, "top_category") },
  "sub_categories/status": { field: "status", endpoint: "sub_categories", handle: (r, id) => patchSubCategory(r, id, "status") },
  "item_category/status": { field: "status", endpoint: "item_category", handle: (r, id) => changeItemCategoryStatus(r, id, "status") },
  "item_sub_category/status": { field: "status", endpoint: "item_sub_category", handle: (r, id) => changeItemSubcategoryStatus(r, id) },
  "items/status": { field: "status", endpoint: "items", handle: (r, id) => patchItem(r, id, "status") },
  "keywords/status": { field: "status", endpoint: "keywords", handle: (r, id) => updateKeywordStatus(r, id) },
  "interest_categories/status": { field: "status", endpoint: "interest_categories", handle: (r, id) => updateInterestCategoryStatus(r, id) },
  "interest_sub_categories/status": { field: "status", endpoint: "interest_sub_categories", handle: (r, id) => updateInterestSubcategoryStatus(r, id) },
  "activities/status": { field: "status", endpoint: "activities", handle: (r, id) => activityStatus(r, id) },
  "core_activities/status": { field: "status", endpoint: "core_activities", handle: (r, id) => patchCore(r, id, "status") },
  "applications/status": { field: "status", endpoint: "applications", handle: (r, id) => patchApplications(r, id, "status") },
  "applications/top_category": { field: "top_category", endpoint: "applications", handle: (r, id) => patchApplications(r, id, "top_category") },
  "faqs/status": { field: "status", endpoint: "faqs", handle: (r, id) => faqStatus(r, id, "status") },
  "faq_categories/status": { field: "status", endpoint: "faq_categories", handle: (r, id) => patchFaqCategoryStatus(r, id) },
  "knowledge_center/status": { field: "status", endpoint: "knowledge_center", handle: (r, id) => statusKnowledge(r, id, "status") },
  "testimonials/status": { field: "status", endpoint: "testimonials", handle: (r, id) => testimonialStatus(r, id) },
  "home_banners/status": { field: "status", endpoint: "home_banners", handle: (r, id) => bannerToggle(r, id, "status") },
  "products/status": { field: "status", endpoint: "products", handle: (r, id) => productStatus(r, id) },
  "products/is_approve": { field: "is_approve", endpoint: "products", handle: (r, id) => productApproval(r, id) },
  "users/status": { field: "status", endpoint: "users", handle: (r, id) => bulk184UserPatch(r, id) },
  "open_enquiries/is_home": { field: "is_home", endpoint: "open_enquiries", handle: (r, id) => bulk179OpenWrite(r, "home_status", id) },
  "enquiries/is_approve": { field: "is_approve", endpoint: "enquiries", handle: (r, id) => bulk181Write(r, "account_status", { id }) },
  "membership_plan/status": { field: "status", endpoint: "membership_plan", handle: (r, id) => membershipPlanToggle(r, id, "status") },
  "ticket_categories/status": { field: "status", endpoint: "ticket_categories", handle: (r, id) => statusCategory(r, id) },
  "tickets/status": { field: "status", endpoint: "tickets", handle: (r, id) => nativeTicketWrite(r, "status", id) },
};

export async function PATCH(request: NextRequest) {
  // Verify the actual HttpOnly cookie supplied by the browser at /admin; never accept credentials from the body.
  const signedCookie = request.cookies.get(adminSessionCookie)?.value;
  if (!readAdminSession(signedCookie)) return answer("Admin session required.", 401);
  if (!adminFaqSameOrigin(request)) return answer("Same-origin request required.", 403);
  const header = request.headers.get("content-type") ?? "";
  if (!/^application\/json(?:\s*;|\s*$)/i.test(header)) return answer("Expected JSON request.", 415);
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (!Number.isFinite(contentLength) || contentLength > 4096) return answer("Request too large.", 413);
  let body: unknown;
  try { const raw = await request.text(); body = raw.length <= 4096 ? JSON.parse(raw) : null; } catch { return answer("Invalid JSON.", 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return answer("Invalid action.", 400);
  const input = body as Record<string, unknown>;
  if (Object.keys(input).length !== 4 || typeof input.resource !== "string" || typeof input.id !== "string" ||
      typeof input.field !== "string" || !Number.isInteger(input.value) || !/^[1-9]\d{0,14}$/.test(input.id)) return answer("Invalid status request.", 400);
  const spec = actions[`${input.resource}/${input.field}`];
  if (!spec || spec.field !== input.field) return answer("Unsupported status action.", 400);
  if (spec.endpoint === "tickets" ? ![2, 3].includes(input.value as number) : ![0, 1].includes(input.value as number)) return answer("Invalid status value.", 400);
  const headers = new Headers(request.headers);
  headers.set("content-type", "application/json");
  headers.delete("content-length");
  // Explicitly rehydrate only the *already verified* Admin cookie for the internal NextRequest.
  // A browser cannot send a Path=/admin cookie to /v2/api; never broaden its cookie path.
  // Some Next.js Request wrappers do not preserve the cookie jar during a synthetic request.
  headers.set("cookie", `${adminSessionCookie}=${signedCookie}`);
  // This is an internal handler call, NOT a network request. The HttpOnly admin cookie remains server-side.
  const suffix = input.field === "is_home" ? "home_status" : input.field === "is_seller" ? "seller_status" :
    input.field === "is_approve" ? "account_status" : input.field === "top_category" ? "category_status" : "status";
  const next = new NextRequest(new URL(`/v2/api/${spec.endpoint}/${encodeURIComponent(input.id)}/${suffix}`, request.url), {
    method: "PATCH", headers, body: JSON.stringify({ [spec.field]: input.value }),
  });
  try {
    const result = await spec.handle(next, input.id);
    // Some native handlers are typed to return undefined. Never treat that as a successful write.
    if (!result) return answer("Native status service returned no response.", 503);
    const responseHeaders = new Headers(result.headers);
    // Diagnostic marker: presence proves the status action used the cookie-scoped adapter.
    // No tokens, cookie values or user identifiers are exposed.
    responseHeaders.set("X-SourceIndia-Status-Adapter", "bulk262");
    responseHeaders.set("Cache-Control", "private, no-store");
    return new Response(result.body, { status: result.status, headers: responseHeaders });
  } catch { return answer("Status service unavailable.", 503); }
}
