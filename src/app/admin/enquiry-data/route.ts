/* BULK224_NATIVE_ADMIN_NO_REMOTE: remote Express URL replaced by native registered GET; signed Admin guard preserved. */
import {nativeAdminGet} from '@/lib/localBulk224NativeAdminGet';
import { NextRequest, NextResponse } from "next/server";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { bulk179Enquiries } from "@/lib/localBulk179Enquiries";
import { bulk180Read } from "@/lib/localBulk180EnquiriesReads";
import { bulk181Read } from "@/lib/localBulk181EnquiriesReads";
import { bulk178OpenEnquiry } from "@/lib/localBulk178OpenEnquiries";
import { buyerEnquiryList } from "@/lib/localBulk193BuyerEnquiries";
import { buyerSortFields, leadSortFields, leadText, leadViews, openSortFields, openViews, type LeadDetailResult, type LeadRecord, type OpenEnquiryDetailResult } from "@/lib/adminEnquiries";

const noStore = { "Cache-Control": "private, no-store" };

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: noStore });
}

class UpstreamError extends Error {
  constructor(readonly status: number) { super("Enquiry service unavailable."); }
}

const record = (item: unknown): LeadRecord => item && typeof item === "object" && !Array.isArray(item) ? item as LeadRecord : {};
const pick = (value: LeadRecord, keys: readonly string[]) =>
  Object.fromEntries(keys.map((key) => [key, value[key]]));
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
const safeSearch = /^[\p{L}\p{M}\p{N} @._+&()\-]{0,100}$/u;
const numericId = /^\d{1,12}$/;
const safeNumber = /^[\p{L}\p{N}_-]{1,100}$/u;

// BULK216: native composite GET. Parent route checks signed Admin cookie before calling these helpers.
async function bulk216EnquiryDetail(request: NextRequest, number: string): Promise<NextResponse | null> {
  try {
    const detailResponse = await bulk181Read(request, number, "detail");
    if (detailResponse.status === 404) return json({message: "Enquiry not found."}, 404);
    if (!detailResponse.ok) return null;
    const item = record(await detailResponse.json());
    const id = leadText(item.id);
    if (!item.enquiry_number || !numericId.test(id)) return null;
    let messages: LeadRecord[] = [];
    if (item.user_id != null) {
      const url = new URL(`/v2/api/enquiries/messages?enq_id=${id}`, request.url);
      const nativeRequest = new NextRequest(url, {headers: {cookie: request.headers.get("cookie") ?? ""}});
      const response = await bulk180Read(nativeRequest, "messages");
      if (!response.ok) return null;
      const data = record(await response.json());
      if (!Array.isArray(data.data)) return null;
      messages = data.data.map((entry: unknown) => pick(record(entry),
        ["id", "user_id", "user_fname", "user_lname", "user_file", "seller_file", "message", "updated_at", "created_at"]));
    }
    let previous = "", next = "";
    const pending = item.is_approve != null && Number(item.is_approve) === 0 && Number(item.is_delete) !== 1;
    if (pending) {
      const [prevResponse, nextResponse] = await Promise.all([
        bulk181Read(request, number, "previous"), bulk181Read(request, number, "next"),
      ]);
      if (!prevResponse.ok || !nextResponse.ok) return null;
      previous = leadText(record(await prevResponse.json()).prev);
      next = leadText(record(await nextResponse.json()).next);
    }
    const product = record(item.product_details);
    return json({
      record: {
        ...pick(item, ["id", "user_id", "enquiry_number", "name", "email", "phone", "company", "from_full_name", "from_email",
          "from_mobile", "from_organization_name", "created_at", "quantity", "description", "is_approve", "is_delete",
          "seller_category_names", "seller_subcategory_names", "enquiry_product"]),
        product_details: {
          ...pick(product, ["title", "slug", "description"]),
          category: record(product.Categories).name,
          sub_category: record(product.SubCategories).name,
          company: record(product.company_info).organization_name,
        },
      }, messages, previous, next,
    } satisfies LeadDetailResult);
  } catch { return null; }
}
async function bulk216OpenDetail(request: NextRequest, id: string): Promise<NextResponse | null> {
  try {
    const detailResponse = await bulk178OpenEnquiry(request, "detail", id);
    if (detailResponse.status === 404) return json({message: "Enquiry not found."}, 404);
    if (!detailResponse.ok) return null;
    const item = record(await detailResponse.json());
    if (!item.id) return null;
    const nativeRequest = new NextRequest(new URL(`/v2/api/open_enquiries/messages?enquiry_id=${id}`, request.url),
      {headers: {cookie: request.headers.get("cookie") ?? ""}});
    const messagesResponse = await bulk178OpenEnquiry(nativeRequest, "messages");
    if (!messagesResponse.ok) return null;
    const raw: unknown = await messagesResponse.json();
    if (!Array.isArray(raw)) return null;
    const messages = raw.map((msg: unknown) => pick(record(msg), ["id", "user_id", "fname", "lname", "message", "created_at"]));
    return json({record: pick(item,
      ["id", "user_id", "fname", "lname", "name", "email", "mobile", "phone", "title", "description", "status", "created_at"]),
      messages} satisfies OpenEnquiryDetailResult);
  } catch { return null; }
}
export async function GET(request: NextRequest) {
  if (!readAdminSession(request.cookies.get(adminSessionCookie)?.value)) {
    return json({ message: "Please sign in again to view enquiries." }, 401);
  }
  // BULK213: native counts require no remote API origin. Admin cookie was checked above.
  if (request.nextUrl.searchParams.get("action") === "counts" && process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1") {
    try {
      const response = await bulk179Enquiries(request, "count");
      if (!response.ok) return json({ message: "Native enquiry counts unavailable." }, 503);
      return json(pick(record(await response.json()), ["getApprove", "status1", "status2", "status0"]));
    } catch { return json({ message: "Native enquiry counts unavailable." }, 503); }
  }
  const base = "/v2/api";
  // BULK214: verified native read; authenticated response parity pending.
  const bulk214Dashboard = request.nextUrl.searchParams.get("action") === "list" &&
    request.nextUrl.searchParams.get("view") === "dashboard" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1";
  // BULK215: native buyer enquiry grid; signed Admin cookie checked above. Private server token never reaches browser.
  const bulk215Buyer = request.nextUrl.searchParams.get("action") === "list" &&
    request.nextUrl.searchParams.get("view") === "buyer" &&
    process.env.SOURCEINDIA_BULK215_LEGACY_READS !== "1" &&
    (process.env.SOURCEINDIA_ADMIN_READ_API_TOKEN ?? "").length >= 32 &&
    (process.env.SOURCEINDIA_ADMIN_READ_API_TOKEN ?? "").length <= 512;
  // BULK216: native composite GET; only the two detail actions are candidates.
  const bulk216Composite = ["detail", "open-detail"].includes(request.nextUrl.searchParams.get("action") ?? "") &&
    process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";
  if (!base && !bulk214Dashboard && !bulk215Buyer && !bulk216Composite) return json({ message: "Enquiry API is not configured." }, 503);
  const query = request.nextUrl.searchParams;
  const action = query.get("action") ?? "list";

  async function fetchValue(path: string): Promise<unknown> {
    const response = await nativeAdminGet(request, `${path}`, {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new UpstreamError(response.status);
    return response.json();
  }

  async function fetchRecord(path: string) {
    return record(await fetchValue(path));
  }

  try {
    if (action === "buyer-users" || action === "buyer-companies") {
      const users = action === "buyer-users";
      const data = await fetchValue(users ? "users/all" : "companies/all");
      if (!Array.isArray(data)) throw new Error("Unexpected buyer filter response.");
      return json(data.map((item) => {
        const row = record(item);
        return {
          id: leadText(row.id),
          name: users ? [leadText(row.fname), leadText(row.lname)].filter(Boolean).join(" ") : leadText(row.organization_name),
        };
      }).filter(({ id, name }) => numericId.test(id) && name));
    }

    if (action === "open-detail") {
      const id = query.get("id") ?? "";
      if (!numericId.test(id)) return json({ message: "Invalid open enquiry ID." }, 400);
      if (bulk216Composite) {
        const nativeResponse = await bulk216OpenDetail(request, id);
        if (nativeResponse) return nativeResponse;
        if (!base) return json({message: "Native open enquiry detail unavailable."}, 503);
      }
      const item = await fetchRecord(`open_enquiries/${id}`);
      if (!item.id) return json({ message: "Enquiry not found." }, 404);
      const messages = await fetchValue(`open_enquiries/messages?enquiry_id=${id}`).then((data) =>
        Array.isArray(data) ? data.map((message) => pick(record(message), ["id", "user_id", "fname", "lname", "message", "created_at"])) : null,
      ).catch(() => null);
      return json({
        record: pick(item, ["id", "user_id", "fname", "lname", "name", "email", "mobile", "phone", "title", "description", "status", "created_at"]),
        messages,
      } satisfies OpenEnquiryDetailResult);
    }

    if (action === "counts") {
      const response = await fetchRecord("enquiries/count");
      return json(pick(response, ["getApprove", "status1", "status2", "status0"]));
    }

    if (action === "detail") {
      const number = query.get("number") ?? "";
      if (!safeNumber.test(number)) return json({ message: "Invalid enquiry number." }, 400);
      if (bulk216Composite) {
        const nativeResponse = await bulk216EnquiryDetail(request, number);
        if (nativeResponse) return nativeResponse;
        if (!base) return json({message: "Native enquiry detail unavailable."}, 503);
      }
      const path = `enquiries/${encodeURIComponent(number)}`;
      const item = await fetchRecord(path);
      if (!item.enquiry_number) return json({ message: "Enquiry not found." }, 404);
      const id = leadText(item.id);
      const pending = item.is_approve != null && Number(item.is_approve) === 0 && Number(item.is_delete) !== 1;
      const [messages, previous, next] = await Promise.all([
        id && /^\d+$/.test(id) && item.user_id != null
          ? fetchRecord(`enquiries/messages?enq_id=${id}`).then((data) => {
            if (!Array.isArray(data.data)) return null;
            return data.data.map((message) => pick(record(message),
              ["id", "user_id", "user_fname", "user_lname", "user_file", "seller_file", "message", "updated_at", "created_at"]));
          }).catch(() => null)
          : [],
        pending ? fetchRecord(`${path}/previous`).then((data) => leadText(data.prev)).catch(() => "") : "",
        pending ? fetchRecord(`${path}/next`).then((data) => leadText(data.next)).catch(() => "") : "",
      ]);
      const product = record(item.product_details);
      return json({
        record: {
          ...pick(item, [
            "id", "user_id", "enquiry_number", "name", "email", "phone", "company", "from_full_name", "from_email",
            "from_mobile", "from_organization_name", "created_at", "quantity", "description", "is_approve", "is_delete",
            "seller_category_names", "seller_subcategory_names", "enquiry_product",
          ]),
          product_details: {
            ...pick(product, ["title", "slug", "description"]),
            category: record(product.Categories).name,
            sub_category: record(product.SubCategories).name,
            company: record(product.company_info).organization_name,
          },
        },
        messages, previous, next,
      } satisfies LeadDetailResult);
    }

    const view = query.get("view");
    const dashboard = view === "dashboard";
    const lead = dashboard || leadViews.some((value) => value === view);
    const open = openViews.some((value) => value === view);
    const buyer = view === "buyer";
    if (action !== "list" || (!lead && !open && !buyer)) return json({ message: "Invalid enquiry view." }, 400);

    const search = query.get("search")?.trim() ?? "";
    const number = query.get("enquiry_no")?.trim() ?? "";
    if ((lead ? !safeSearch.test(search) || Boolean(number && !safeNumber.test(number)) : search.length > 100)) {
      return json({ message: "Enter a valid search term or enquiry number." }, 400);
    }
    const limit = Number(query.get("limit") ?? (buyer ? 10 : 25));
    const page = Number(query.get("page") ?? 1);
    if (!(buyer ? [10, 25, 50, 100] : [25, 50, 100]).includes(limit) || !Number.isSafeInteger(page) || page < 1) {
      return json({ message: "Invalid page or page size." }, 400);
    }
    const sortFields = lead ? leadSortFields : open ? openSortFields : buyerSortFields;
    const sortBy = sortFields.find((field) => field === query.get("sortBy")) ?? "id";
    const upstream = new URLSearchParams({
      page: String(page), limit: String(limit), sortBy, sort: query.get("sort") === "ASC" ? "ASC" : "DESC",
    });
    if (search) upstream.set("search", search);
    if (dashboard) upstream.set("viewType", "dashboard");
    if (lead && !dashboard) {
      upstream.set("viewType", "leads");
      upstream.set("getPublic", String(view === "public"));
      upstream.set("getApprove", String(view === "approved"));
      upstream.set("getNotApprove", String(view === "pending"));
      upstream.set("getDeleted", String(view === "deleted"));
      if (number) upstream.set("enquiry_no", number);
    }
    if (open) upstream.set("getDeleted", String(view === "open-deleted"));
    const filters = lead ? ["category", "sub_category"] : buyer ? ["user_id", "company_id"] : [];
    for (const field of filters) {
      const value = query.get(field);
      if (value && numericId.test(value)) upstream.set(field, value);
    }
    const start = query.get("startDate") ?? "";
    const end = query.get("endDate") ?? "";
    if (!buyer && (start || end)) {
      if (!isDate(start) || !isDate(end) || start > end) return json({ message: "Select a valid date range." }, 400);
      upstream.set("dateRange", "customrange");
      upstream.set("startDate", start);
      upstream.set("endDate", end);
    }

    const path = lead ? "enquiries/server-side" : open ? "open_enquiries/server-side" : "buyerenquiry/admin";
    const result = await (async () => {
      if (buyer && bulk215Buyer) {
        try {
          // Only pass sanitized, bounded adapter query and the server-side private read token.
          const nativeUrl = new URL(`/v2/api/buyerenquiry/admin?${upstream}`, request.url);
          const nativeReq = new NextRequest(nativeUrl, {
            headers: { authorization: `Bearer ${process.env.SOURCEINDIA_ADMIN_READ_API_TOKEN}` },
          });
          const nativeRes = await buyerEnquiryList(nativeReq, "admin");
          if (nativeRes.ok) {
            const nativeData = record(await nativeRes.json());
            const total = Number(nativeData.totalRecords);
            const filtered = Number(nativeData.filteredRecords);
            if (Array.isArray(nativeData.data) && Number.isSafeInteger(total) &&
                Number.isSafeInteger(filtered) && total >= 0 && filtered >= 0)
              return { ...nativeData, totalRecords: total, filteredRecords: filtered };
          }
        } catch { /* Keep legacy GET fallback on native unavailability. */ }
      }
      if (dashboard && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1") {
        try {
          const url = new URL(`/v2/api/enquiries/server-side?${upstream}`, request.url);
          const nativeRequest = new NextRequest(url, { headers: { cookie: request.headers.get("cookie") ?? "" } });
          const response = await bulk179Enquiries(nativeRequest, "grid");
          if (response.ok) {
            const value = record(await response.json());
            if (Array.isArray(value.data) && Number.isSafeInteger(value.totalRecords) &&
                Number.isSafeInteger(value.filteredRecords)) return value;
          }
        } catch { /* Fall back to existing GET adapter. */ }
      }
      if (!base) throw new UpstreamError(503);
      return fetchRecord(`${path}?${upstream}`);
    })();
    if (!Array.isArray(result.data) || !Number.isFinite(result.totalRecords) || !Number.isFinite(result.filteredRecords)) {
      throw new Error("Unexpected enquiry list response.");
    }
    const leadFields = ["id", "enquiry_number", "quantity", "product_name", "enquiry_product", "product_slug", "created_at", "updated_at",
      "from_full_name", "from_organization_name", "from_organization_slug", "from_email", "from_mobile", "from_user_type",
      "to_full_name", "to_organization_name", "to_organization_slug", "to_email", "to_mobile", "to_user_type",
      "category_name", "sub_category_name", "is_approve", "is_delete"];
    const openFields = ["id", "name", "email", "phone", "user_type", "title", "description", "is_home", "created_at", "updated_at"];
    const party = (entry: unknown) => {
      const person = record(entry);
      return { ...pick(person, ["fname", "lname"]), company_info: pick(record(person.company_info), ["organization_name", "organization_slug"]) };
    };
    const data = result.data.map((item) => {
      const row = record(item);
      if (!buyer) return pick(row, lead ? leadFields : openFields);
      return { ...pick(row, ["id", "title", "message", "created_at"]), sender: party(row.sender), receiver: party(row.receiver) };
    });
    return json({ ...pick(result, ["totalRecords", "filteredRecords"]), data });
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404 && (action === "detail" || action === "open-detail")) {
      return json({ message: "Enquiry not found." }, 404);
    }
    return json({ message: "Enquiry API data could not be loaded. Please try again." }, 502);
  }
}
