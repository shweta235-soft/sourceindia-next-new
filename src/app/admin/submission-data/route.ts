/* BULK224_NATIVE_ADMIN_NO_REMOTE: remote Express URL replaced by native registered GET; signed Admin guard preserved. */
import {nativeAdminGet} from '@/lib/localBulk224NativeAdminGet';
import { NextRequest, NextResponse } from "next/server";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { leadText, type LeadRecord } from "@/lib/adminEnquiries";
import { registrationCategories } from "@/lib/adminSubmissions";
import { bulk219Supports, bulk219SubmissionRead } from "@/lib/localBulk219AdminReads";
import { bulk115AllLocations, bulk115ByState } from "@/lib/localBulk115Location";
import { registrationsServerSide } from "@/lib/localBulk147Registrations";
import { bulk218RegistrationExport } from "@/lib/localBulk218AdminReads";

const contactFields = ["id", "full_name", "fname", "lname", "email", "subject", "created_at", "updated_at"];
const registrationFields = ["id", "category", "name", "email", "mobile", "state_name", "city_name", "designation", "organization", "created_at", "updated_at"];
const emailFields = ["id", "title", "email_for", "subject", "status", "getStatus", "created_at", "updated_at"];
const emailDetailFields = [...emailFields, "description", "message", "is_seller_direct"];
const membershipFields = ["id", "name", "sub_title", "user", "category", "product", "price", "status", "getStatus", "created_at", "updated_at"];
const membershipDetailFields = ["expire_days", "is_default", "free", "elcina_plan"];
const locationID = /^\d{1,12}$/;

function record(value: unknown): LeadRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? value as LeadRecord : {};
}

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: NextRequest) {
  if (!readAdminSession(request.cookies.get(adminSessionCookie)?.value)) {
    return json({ message: "Please sign in again to view these records." }, 401);
  }
  const base = "/v2/api";
  // BULK211: native admin location reads; other submission actions remain on compatibility backend.
  async function read(path: string): Promise<unknown> {
    const candidate219 = await bulk219SubmissionRead(request, path);
    if (candidate219) {
      if (candidate219.ok) return candidate219.json();
      // An unavailable native database may use the existing backend only when configured.
      // Never bypass native authorization or invalid-input errors.
      if (candidate219.status < 500 || !base) throw new Error(`Native ${candidate219.status}`);
    }
    let response: Response;
    if (path === "location/states") response = await bulk115AllLocations("states");
    else if (/^location\/cities\/\d{1,12}$/.test(path)) response = await bulk115ByState(path.slice("location/cities/".length));
    else if (process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1" && path.startsWith("registrations/server-side?")) {
      response = await registrationsServerSide(new NextRequest(new URL(`/v2/api/${path}`, request.url)));
    } else if (path === "registrations" && process.env.SOURCEINDIA_BULK218_LEGACY_READS !== "1" &&
               request.nextUrl.searchParams.get("action") === "export") {
      response = await bulk218RegistrationExport(new NextRequest(request.url, {
        headers: { cookie: request.headers.get("cookie") ?? "" },
      }));
    } else {
      if (!base) throw new Error("Remote submission records API is not configured.");
      response = await nativeAdminGet(request, `${path}`, {cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000)});
    }
    if (!response.ok) throw new Error(`Upstream ${response.status}`);
    return response.json();
  }
  const params = request.nextUrl.searchParams;
  const kind = params.get("kind");
  const action = params.get("action");
  const native219 = bulk219Supports(kind, action);
  const nativeRegistrationGrid = process.env.SOURCEINDIA_BULK217_LEGACY_READS !== "1" &&
    kind === "registrations" && (action === null || action === "list");
  const nativeRegistrationExport = process.env.SOURCEINDIA_BULK218_LEGACY_READS !== "1" &&
    kind === "registrations" && action === "export";
  if (!base && !native219 && action !== "states" && action !== "cities" && !nativeRegistrationGrid && !nativeRegistrationExport) {
    return json({ message: "The records API is not configured." }, 503);
  }
  const deleted = params.get("deleted") === "true";
  const state = params.get("state") ?? "";

  try {
    if (action === "states" || action === "cities") {
      if (action === "cities" && !locationID.test(state)) return json({ message: "Invalid state." }, 400);
      const options = await read(action === "states" ? "location/states" : `location/cities/${state}`);
      if (!Array.isArray(options)) throw new Error("Unexpected options.");
      return json(options.map((item) => {
        const row = record(item);
        return { id: leadText(row.id), name: leadText(row.name) };
      }).filter(({ id, name }) => locationID.test(id) && name));
    }
    if (kind !== "contacts" && kind !== "registrations" && kind !== "membership_plan" && kind !== "emails") {
      return json({ message: "Unknown records list." }, 400);
    }

    const contacts = kind === "contacts";
    const membership = kind === "membership_plan";
    const emails = kind === "emails";
    const fields = contacts ? contactFields : membership ? membershipFields : emails ? emailFields : registrationFields;
    const toRow = (value: unknown, keys = fields) => {
      const row = record(value);
      return Object.fromEntries(keys.map((field) => [field, leadText(row[field])]));
    };

    if (action === "detail") {
      const id = params.get("id") ?? "";
      if (emails) {
        if (!locationID.test(id)) return json({ message: "Invalid email template." }, 400);
        const email = record(await read(`emails/${id}`));
        if ((email.id != null && leadText(email.id) !== id) || !Object.hasOwn(email, "title")) {
          return json({ message: "Email template could not be loaded." }, 404);
        }
        return json(toRow(email, emailDetailFields));
      }
      if (!membership || !locationID.test(id)) return json({ message: "Invalid membership plan." }, 400);
      const plan = record(await read(`membership_plan/${id}`));
      if ((plan.id != null && leadText(plan.id) !== id) || !membershipDetailFields.some((key) => Object.hasOwn(plan, key))) {
        return json({ message: "Membership plan could not be loaded." }, 404);
      }
      return json(toRow(plan, membershipDetailFields));
    }

    if (action === "export") {
      const rows = await read(kind);
      if (!Array.isArray(rows)) throw new Error("Unexpected export.");
      if (emails) return json(rows.map((row) => toRow(row)));
      const expected = deleted ? "1" : "0";
      return json(rows.filter((row) => leadText(record(row).is_delete) === expected).map((row) => toRow(row)));
    }

    const page = params.get("page") ?? "";
    const limit = params.get("limit") ?? "";
    const sortBy = params.get("sortBy") ?? "";
    const sortFields = contacts ? ["id", "full_name", "email", "subject", "created_at", "updated_at"] :
      emails ? ["id", "title", "email_for", "subject", "status", "created_at", "updated_at"] :
      membership ? ["id", "name", "user", "category", "product", "price", "created_at", "updated_at"] :
        ["id", "category", "name", "state_name", "designation", "organization", "created_at", "updated_at"];
    const upstream = new URLSearchParams({
      page: /^\d{1,8}$/.test(page) && Number(page) > 0 ? page : "1",
      limit: ["25", "50", "100"].includes(limit) ? limit : "25",
      search: (params.get("search") ?? "").slice(0, 100),
      sortBy: sortFields.includes(sortBy) ? sortBy : "id",
      sort: params.get("sort") === "ASC" ? "ASC" : "DESC",

    });
    if (emails) upstream.set("emailFor", (params.get("emailFor") ?? "").slice(0, 100));
    else upstream.set("getDeleted", String(deleted));
    const from = params.get("startDate") ?? "";
    const to = params.get("endDate") ?? "";
    if (!emails && deleted && [from, to].every((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)) && from <= to) {
      upstream.set("dateRange", "customrange");
      upstream.set("startDate", from);
      upstream.set("endDate", to);
    }
    if (kind === "registrations" && !deleted) {
      for (const field of ["registrationName", "registrationEmail", "registrationMobile"]) {
        upstream.set(field, (params.get(field) ?? "").slice(0, 100));
      }
      const city = params.get("city") ?? "";
      const category = params.get("registrationCategory") ?? "";
      if (locationID.test(state)) upstream.set("state", state);
      if (locationID.test(state) && locationID.test(city)) upstream.set("city", city);
      if (registrationCategories.some((label) => label.toLowerCase() === category)) upstream.set("registrationCategory", category);
    }
    const result = record(await read(`${kind}/server-side?${upstream}`));
    const totalRecords = Number(result.totalRecords);
    const filteredRecords = Number(result.filteredRecords);
    if (!Array.isArray(result.data) || ![totalRecords, filteredRecords].every((count) => Number.isSafeInteger(count) && count >= 0)) {
      throw new Error("Unexpected list.");
    }
    return json({ data: result.data.map((row) => toRow(row)), totalRecords, filteredRecords });
  } catch {
    return json({ message: "Unable to load records from the upstream service." }, 502);
  }
}
