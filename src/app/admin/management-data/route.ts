import { type NextRequest, NextResponse } from "next/server";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { leadText, type LeadRecord } from "@/lib/adminEnquiries";
import { managementLists, type ManagementList } from "@/lib/adminManagement";
import { getList, getGrid } from "@/lib/localBulk119PublicReads";

function record(value: unknown): LeadRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? value as LeadRecord : {};
}

function pick(value: unknown, keys: string[]) {
  const row = record(value);
  return Object.fromEntries(keys.map((key) => [
    key, typeof row[key] === "boolean" ? String(Number(row[key])) : leadText(row[key]),
  ]));
}

function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: NextRequest) {
  if (!readAdminSession(request.cookies.get(adminSessionCookie)?.value)) {
    return json({ message: "Please sign in again to view these records." }, 401);
  }
  const params = request.nextUrl.searchParams;
  const kind = params.get("kind") ?? "";
  const action = params.get("action");
  if (!Object.hasOwn(managementLists, kind) || (action !== "list" &&
    ((action !== "options" && action !== "export") || kind === "category_conflict_logs"))) {
    return json({ message: "Unknown management view." }, 400);
  }

  // BULK213: Sub Admin role dropdown is sourced from the native roles read.
  if (kind === "sub_admin" && action === "options" && process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1") {
    try {
      const response = await getList("roles");
      if (!response.ok) return json({ message: "Native role options unavailable." }, 503);
      const data: unknown = await response.json();
      if (!Array.isArray(data)) return json({ message: "Invalid native role options." }, 502);
      return json(data.map((row) => record(row)).filter((row) => Number(row.is_delete ?? 0) === 0)
        .map((row) => pick(row, ["id", "name"])).filter(({ id, name }) => id && name));
    } catch { return json({ message: "Native role options unavailable." }, 503); }
  }
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");
  // BULK214: verified native read; authenticated response parity pending.
  const bulk214Roles = kind === "roles" && action === "list" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1";
  if (!base && !bulk214Roles) return json({ message: "The management API is not configured." }, 503);
  const { fields, sort } = managementLists[kind as ManagementList];

  async function read(path: string) {
    const response = await fetch(`${base}/${path}`, {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error("Management service unavailable.");
    return response.json() as Promise<unknown>;
  }

  try {
    if (action === "options" || action === "export") {
      const result = await read(action === "export" ? kind : kind === "roles" ? "ticket_categories" : "roles");
      if (!Array.isArray(result)) throw new Error("Unexpected record list.");
      const rows = result.filter((row) => Number(record(row).is_delete ?? 0) === 0);
      if (action === "export") return json(rows.map((row) => pick(row, fields)));
      return json(rows.map((row) => pick(row, ["id", "name"])).filter(({ id, name }) => id && name));
    }

    const page = params.get("page") ?? "";
    const limit = params.get("limit") ?? "";
    const sortBy = params.get("sortBy") ?? "";
    const query = new URLSearchParams({
      page: /^\d{1,8}$/.test(page) && Number(page) > 0 ? page : "1",
      limit: ["25", "50", "100"].includes(limit) ? limit : "25",
      search: (params.get("search") ?? "").slice(0, 100),
      sortBy: sort.includes(sortBy) ? sortBy : "id",
      sort: params.get("sort") === "ASC" ? "ASC" : "DESC",
    });
    const list = await (async () => {
      if (bulk214Roles) {
        try {
          const nativeReq = new Request(new URL(`/v2/api/roles/server-side?${query}`, request.url));
          const nativeRes = await getGrid(nativeReq, "roles");
          if (nativeRes.ok) {
            const data = record(await nativeRes.json());
            if (Array.isArray(data.data) && Number.isSafeInteger(data.totalRecords) && Number.isSafeInteger(data.filteredRecords)) {
              return { ...data, data: data.data.map((value: unknown) => {
                const row = record(value);
                return { ...row, getStatus: Number(row.status) === 1 ? "Active" : "Inactive" };
              }) };
            }
          }
        } catch { /* Fall back to existing GET adapter. */ }
      }
      if (!base) throw new Error("Remote roles API not configured.");
      return record(await read(`${kind}/server-side?${query}`));
    })();
    const totalRecords = Number(list.totalRecords);
    const filteredRecords = Number(list.filteredRecords);
    if (!Array.isArray(list.data) || ![totalRecords, filteredRecords].every((count) => Number.isSafeInteger(count) && count >= 0)) {
      throw new Error("Unexpected management data.");
    }
    return json({ data: list.data.map((row) => pick(row, fields)), totalRecords, filteredRecords });
  } catch {
    return json({ message: "Management data could not be loaded." }, 502);
  }
}
