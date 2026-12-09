/** BULK263: same-origin Admin write routing plus BULK245 abortable GET optimization.
 * Native Admin mutations use /admin so the HttpOnly Path=/admin cookie is present.
 * Public and Account requests are unchanged; server calls are unchanged.
 */
const adminNativeWriteResources = new Set([
  "tickets", "ticket_categories", "products", "categories", "sub_categories",
  "item_category", "item_sub_category", "items", "keywords", "faq_categories", "faqs",
  "home_banners", "front_menu", "settings", "seo_pages", "emails", "seller_mail_histories",
  "users", "sellers", "buyers", "open_enquiries", "enquiries", "core_activities",
  "activities", "registrations", "membership_plan", "interest_categories",
  "interest_sub_categories", "testimonials", "roles", "sub_admin", "shortcut",
  "knowledge_center", "applications", "contacts", "newsletters", "newsletter_histories",
]);

export async function lifecycleFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin") &&
      !["GET", "HEAD", "OPTIONS"].includes(method) && !(input instanceof Request)) {
    try {
      const url = new URL(input.toString(), window.location.origin);
      if (url.origin === window.location.origin && url.pathname.startsWith("/v2/api/")) {
        const path = url.pathname.slice("/v2/api/".length) + url.search;
        const resource = path.split("/")[0];
        if (adminNativeWriteResources.has(resource)) {
          return fetch(`/admin/native-write?path=${encodeURIComponent(path)}`, {
            ...init, method, credentials: "same-origin", cache: init.cache ?? "no-store",
          });
        }
      }
    } catch { /* Invalid URLs are handled by the original fetch below. */ }
  }
  if (typeof window === "undefined" || !init.signal || method !== "GET") return fetch(input, init);
  await Promise.resolve();
  if (init.signal.aborted) {
    throw init.signal.reason ?? new DOMException("Request aborted before dispatch", "AbortError");
  }
  return fetch(input, init);
}
