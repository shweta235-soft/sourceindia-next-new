/* BULK224_NATIVE_ADMIN_NO_REMOTE: remote Express URL replaced by native registered GET; signed Admin guard preserved. */
import {nativeAdminGet} from '@/lib/localBulk224NativeAdminGet';
import { type NextRequest, NextResponse } from "next/server";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { leadText, type LeadRecord } from "@/lib/adminEnquiries";
import { managementLists, type ManagementList } from "@/lib/adminManagement";
import { getList, getGrid } from "@/lib/localBulk119PublicReads";
import { listSubAdmin, subAdminGrid } from "@/lib/localBulk150SubAdmin";
import { localAccountDatabase } from "@/lib/localAccountDatabase";
import type { RowDataPacket } from "mysql2/promise";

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
  const base = "/v2/api";
  // BULK214: verified native read; authenticated response parity pending.
  const bulk214Roles = kind === "roles" && action === "list" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1";
  // BULK216: native composite GET; both operations require signed Admin session.
  const bulk216RolesExport = kind === "roles" && action === "export" && process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";
  const bulk216SubAdminGrid = kind === "sub_admin" && action === "list" && process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";
  if (!base && !bulk214Roles && !bulk216RolesExport && !bulk216SubAdminGrid) return json({ message: "The management API is not configured." }, 503);
  const { fields, sort } = managementLists[kind as ManagementList];

  async function read(path: string) {
    const response = await nativeAdminGet(request, `${path}`, {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error("Management service unavailable.");
    return response.json() as Promise<unknown>;
  }

  try {
    if (bulk216RolesExport) {
      try {
        const pool = localAccountDatabase();
        if (!pool) throw new Error("Native database unavailable");
        // Static read-only SQL uses the same join as native roles/server-side, adding is_delete for export filtering.
        const [rows] = await pool.execute<RowDataPacket[]>(`SELECT r.role_id AS id,r.name,r.ticket_category,tc.name AS category_name,
          r.status,r.is_delete,r.created_at,r.updated_at FROM roles r
          LEFT JOIN ticket_categories tc ON tc.ticket_category_id=r.ticket_category
          WHERE (r.is_delete=0 OR r.is_delete IS NULL) ORDER BY r.role_id ASC LIMIT 10001`);
        if (rows.length > 10000) throw new Error("Native roles export limit exceeded");
        return json(rows.map((entry: RowDataPacket) => {
          const row = record(entry);
          return pick({...row,getStatus:Number(row.status)===1?"Active":"Inactive"},fields);
        }));
      } catch { if (!base) return json({message:"Native roles export unavailable."},503); }
    }
    if (bulk216SubAdminGrid) {
      try {
        const [gridResponse, listResponse] = await Promise.all([subAdminGrid(request), listSubAdmin(request)]);
        if (!gridResponse.ok || !listResponse.ok) throw new Error("Native Sub Admin reads unavailable");
        const grid = record(await gridResponse.json());
        const all: unknown = await listResponse.json();
        const totalRecords = Number(grid.totalRecords), filteredRecords = Number(grid.filteredRecords);
        if (!Array.isArray(grid.data) || !Array.isArray(all) ||
            ![totalRecords,filteredRecords].every(n => Number.isSafeInteger(n) && n >= 0))
          throw new Error("Invalid native Sub Admin response");
        const addresses = new Map(all.map((entry: unknown) => {
          const row = record(entry);
          return [String(row.id),row.address ?? ""] as const;
        }));
        return json({data: grid.data.map((entry: unknown) => {
          const row = record(entry);
          if (!addresses.has(String(row.id))) throw new Error("Missing Sub Admin address mapping");
          return pick({...row,address:addresses.get(String(row.id)),getStatus:Number(row.status)===1?"Active":"Inactive"},fields);
        }),totalRecords,filteredRecords});
      } catch { if (!base) return json({message:"Native Sub Admin list unavailable."},503); }
    }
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
