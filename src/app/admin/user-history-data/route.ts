/* BULK224_NATIVE_ADMIN_NO_REMOTE: remote Express URL replaced by native registered GET; signed Admin guard preserved. */
import {nativeAdminGet} from '@/lib/localBulk224NativeAdminGet';
import { NextRequest, NextResponse } from "next/server";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { leadText, type LeadRecord } from "@/lib/adminEnquiries";
import { userHistorySteps, userHistoryTextFilters } from "@/lib/adminUserHistory";
import { bulk115AllLocations, bulk115ByState, bulk115StatesForCountry } from "@/lib/localBulk115Location";
import { bulk182Users } from "@/lib/localBulk182Users";

const sortFields = ["id", "organization_name", "steps", "is_seller", "created_at", "updated_at"];
const listFields = ["id", "organization_name", "organization_slug", "elcina_member", "full_name", "email", "mobile", "country_name",
  "state_data", "city_data", "status", "is_seller", "steps", "is_approve", "is_delete", "is_complete", "member_role", "role", "created_at", "updated_at"];
const exportFields = ["getStatus", "company_name", "membership_plan_name", "fname", "lname", "email", "mobile",
  "country_name", "state_name", "city_name", "getUserStatus", "created_at", "updated_at", "status", "is_seller"];
const numericID = /^\d{1,12}$/;

function record(value: unknown): LeadRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? value as LeadRecord : {};
}

function pick(value: unknown, fields: string[]) {
  const row = record(value);
  return Object.fromEntries(fields.map((field) => {
    const item = row[field];
    return [field, typeof item === "boolean" ? String(Number(item)) : leadText(item)];
  }));
}

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: NextRequest) {
  if (!readAdminSession(request.cookies.get(adminSessionCookie)?.value)) {
    return json({ message: "Please sign in again to view user history." }, 401);
  }
  const base = "/v2/api";
  // BULK211: native history dropdown locations; signup list/export still use compatibility backend.
  async function read(path: string): Promise<unknown> {
    let response: Response;
    const states = /^location\/states\/(\d{1,12})$/.exec(path);
    const cities = /^location\/cities\/(\d{1,12})$/.exec(path);
    if (path === "location/countries") response = await bulk115AllLocations("countries");
    else if (states) response = await bulk115StatesForCountry(new Request(new URL(`/v2/api/location/states/${states[1]}`, request.url)), states[1]);
    else if (cities) response = await bulk115ByState(cities[1]);
    else if (process.env.SOURCEINDIA_BULK220_LEGACY_READS !== "1" &&
         path.startsWith("signup/server-side?")) {
  response = await bulk182Users(new NextRequest(new URL(`/v2/api/${path}`, request.url), {
    headers: { cookie: request.headers.get("cookie") ?? "" },
  }), "server-side");
} else if (process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1" && path === "signup/all_users") {
      response = await bulk182Users(new NextRequest(new URL("/v2/api/signup/all_users", request.url), {
        headers: { cookie: request.headers.get("cookie") ?? "" },
      }), "all_users");
    } else {
      if (!base) throw new Error("Remote signup history API is not configured.");
      response = await nativeAdminGet(request, `${path}`, {cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000)});
    }
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }
  const params = request.nextUrl.searchParams;
  const action = params.get("action");
  const nativeHistoryExport = action === "export" && process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1";
const nativeHistoryList = action === "list" &&
  process.env.SOURCEINDIA_BULK220_LEGACY_READS !== "1"; // BULK221 native all User History filters
  if (!base && !["countries", "states", "cities"].includes(action ?? "") && !nativeHistoryExport && !nativeHistoryList) {
    return json({ message: "The user history API is not configured." }, 503);
  }
  try {
    if (action === "countries" || action === "states" || action === "cities") {
      const parent = params.get("parent") ?? "";
      if (action !== "countries" && !numericID.test(parent)) return json({ message: "Invalid location." }, 400);
      const rows = await read(action === "countries" ? "location/countries" : `location/${action}/${parent}`);
      const options = Array.isArray(rows) ? rows : record(rows).data;
      if (!Array.isArray(options)) throw new Error("Unexpected location options.");
      return json(options.map((row) => pick(row, ["id", "name"])).filter(({ id, name }) => numericID.test(id) && name));
    }
    if (action === "export") {
      const rows = await read("signup/all_users");
      if (!Array.isArray(rows)) throw new Error("Unexpected user history export.");
      return json(rows.map((row) => pick(row, exportFields)));
    }
    if (action !== "list") return json({ message: "Unknown user history view." }, 400);

    const page = params.get("page") ?? "";
    const limit = params.get("limit") ?? "";
    const sort = params.get("sortBy") ?? "";
    const step = params.get("mail_type") ?? "";
    const query = new URLSearchParams({
      page: /^\d{1,8}$/.test(page) && Number(page) > 0 ? page : "1",
      limit: ["25", "50", "100"].includes(limit) ? limit : "25",
      search: (params.get("search") ?? "").slice(0, 100),
      sortBy: sortFields.includes(sort) ? sort : "id",
      sort: params.get("sort") === "ASC" ? "ASC" : "DESC",
      mail_type: userHistorySteps.some(([value]) => value === step) ? step : "",
    });
    for (const [key] of userHistoryTextFilters) query.set(key, (params.get(key) ?? "").trim().slice(0, 100));
    let hasParent = true;
    for (const key of ["country", "state", "city"]) {
      const value = params.get(key) ?? "";
      hasParent = hasParent && numericID.test(value);
      query.set(key, hasParent ? value : "");
    }
    const result = record(await read(`signup/server-side?${query}`));
    const totalRecords = Number(result.totalRecords);
    const filteredRecords = Number(result.filteredRecords);
    if (!Array.isArray(result.data) || ![totalRecords, filteredRecords].every((count) => Number.isSafeInteger(count) && count >= 0)) {
      throw new Error("Unexpected user history list.");
    }
    return json({
      data: result.data.map((item) => {
  if (!nativeHistoryList) return pick(item, listFields);
  const row = record(item);
  return pick({
    ...row,
    steps: row.step,
    state_data: row.state_name,
    city_data: row.city_name,
  }, listFields);
}),
      totalRecords,
      filteredRecords,
    });
  } catch {
    return json({ message: "User history data could not be loaded." }, 502);
  }
}
