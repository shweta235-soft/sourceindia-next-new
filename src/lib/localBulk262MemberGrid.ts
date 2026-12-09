/** BULK262: Real DB-backed signed member grid recovery for all list variants.
 * Used only after the richer native grid fails, or for Buyer notCompleted (not supported by the old grid).
 * No fabricated counts, no remote Express or unauthenticated access. */
import "server-only";
import type { RowDataPacket } from "mysql2";
import { localAccountDatabase } from "@/lib/localAccountDatabase";

type Kind = "buyers" | "sellers";
type Variant = "all" | "inactive" | "notApproved" | "notCompleted" | "deleted";
export type RecoveryResult = { data: Record<string, unknown>[]; totalRecords: number; filteredRecords: number };
const variants = new Set<Variant>(["all", "inactive", "notApproved", "notCompleted", "deleted"]);
const orderFields: Record<string, string> = {
  id: "u.user_id", full_name: "CONCAT_WS(' ',u.fname,u.lname)", user_company: "u.user_company",
  address: "u.address", organization_name: "ci.organization_name", designation: "ci.designation",
  user_category: "ci.user_category", country_name: "co.name", state_name: "st.name",
  city_name: "ct.name", coreactivity_name: "ca.name", activity_name: "ac.name",
  created_at: "u.created_at", updated_at: "u.updated_at", approve_date: "u.approve_date",
};
const digits = (value: string) => /^[1-9]\d{0,14}$/.test(value);
const escapeLike = (value: string) => `%${value.replace(/[!%_]/g, c => "!" + c)}%`;

export async function recoverMemberGrid(kind: Kind, query: URLSearchParams): Promise<RecoveryResult | null> {
  const variant = query.get("variant") === "active" ? "all" : query.get("variant") ?? "all";
  if (!variants.has(variant as Variant)) return null;
  const pageRaw = query.get("page") ?? "1";
  const limitRaw = query.get("limit") ?? "25";
  if (!digits(pageRaw) || !/^(10|25|50|100)$/.test(limitRaw)) return null;
  const page = Number(pageRaw), limit = Number(limitRaw);
  if (!Number.isSafeInteger(page) || (page - 1) * limit > 1_000_000) return null;
  const sortBy = query.get("sortBy") ?? "id";
  const sortColumn = orderFields[sortBy];
  const direction = query.get("sort") === "ASC" ? "ASC" : "DESC";
  if (!sortColumn || !["ASC", "DESC"].includes(query.get("sort") ?? "DESC")) return null;
  const database = localAccountDatabase();
  if (!database) return null;

  const where: string[] = ["u.is_seller = ?"];
  const baseBinds: Array<string | number> = [kind === "sellers" ? 1 : 0];
  if (variant === "deleted") where.push("u.is_delete = 1");
  else {
    where.push("u.is_delete = 0");
    if (variant === "all") where.push("u.status = 1", "u.is_complete = 1", "u.is_approve = 1", "u.member_role = 1");
    if (variant === "inactive") {
      where.push("u.status = 0");
      if (kind === "sellers") where.push("u.member_role = 1", "u.is_complete = 1", "u.is_approve = 1");
    }
    if (variant === "notApproved") where.push("u.status = 1", "u.member_role = 1", "u.is_approve = 0", "u.is_complete = 1");
    if (variant === "notCompleted") {
      where.push("u.is_complete = 0");
      if (kind === "sellers") where.push("u.status = 1", "u.member_role = 1", "u.is_approve = 0");
    }
  }
  if (query.get("todayOnly") === "true") where.push("DATE(u.created_at) = CURRENT_DATE()");
  const totalWhere = where.join(" AND ");
  const filters: string[] = [...where];
  const params: Array<string | number> = [...baseBinds];
  const equal: Record<string, string> = {country:"u.country", state:"u.state", city:"u.city", core_activity:"ci.core_activity", activity:"ci.activity", nature_business:"ci.nature_business", elcina_member:"u.elcina_member"};
  for (const [key, col] of Object.entries(equal)) {
    const value = query.get(key)?.trim() ?? "";
    if (value.length > 80 || /[\u0000-\u001f]/.test(value)) return null;
    if (value) { filters.push(`${col} = ?`); params.push(value); }
  }
  const like: Record<string, string> = {
    customerId: "CAST(u.user_id AS CHAR)", firstName: "u.fname", lastName: "u.lname",
    organizationName: "ci.organization_name", designation: "ci.designation", full_name: "CONCAT_WS(' ',u.fname,u.lname)",
  };
  for (const [key, col] of Object.entries(like)) {
    const value = query.get(key)?.trim() ?? "";
    if (value.length > 140 || /[\u0000-\u001f]/.test(value)) return null;
    if (value) { filters.push(`${col} LIKE ? ESCAPE '!'`); params.push(escapeLike(value)); }
  }
  const search = query.get("search")?.trim() ?? "";
  if (search.length > 140 || /[\u0000-\u001f]/.test(search)) return null;
  if (search) {
    const cols = ["u.fname", "u.lname", "u.email", "u.mobile", "ci.organization_name", "u.user_company"];
    filters.push("(" + cols.map(col => `${col} LIKE ? ESCAPE '!'`).join(" OR ") + ")");
    params.push(...cols.map(() => escapeLike(search)));
  }
  const category = query.get("categoryId") ?? "";
  if (category) {
    if (!digits(category)) return null;
    filters.push("EXISTS (SELECT 1 FROM seller_categories sc WHERE sc.user_id=u.user_id AND sc.category_id = ?)");
    params.push(Number(category));
  }
  const sourcing = query.get("sourcing_interest") ?? "";
  if (sourcing) {
    if (kind !== "buyers" || !["yes", "no"].includes(sourcing)) return null;
    filters.push(`${sourcing === "no" ? "NOT " : ""}EXISTS (SELECT 1 FROM buyer_sourcing_interests bsi WHERE bsi.user_id=u.user_id)`);
  }
  const start = query.get("startDate") ?? "", end = query.get("endDate") ?? "";
  if (start || end) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || start > end) return null;
    filters.push("u.created_at >= ?", "u.created_at < DATE_ADD(?, INTERVAL 1 DAY)");
    params.push(start, end);
  }
  const from = ` FROM users u
    LEFT JOIN company_info ci ON ci.company_id = u.company_id
    LEFT JOIN countries co ON co.country_id = CAST(u.country AS UNSIGNED)
    LEFT JOIN states st ON st.state_id = CAST(u.state AS UNSIGNED)
    LEFT JOIN cities ct ON ct.city_id = CAST(u.city AS UNSIGNED)
    LEFT JOIN core_activities ca ON ca.core_activity_id = CAST(ci.core_activity AS UNSIGNED)
    LEFT JOIN activities ac ON ac.activity_id = CAST(ci.activity AS UNSIGNED)
    LEFT JOIN membership_plans mp ON mp.membership_plan_id = CAST(ci.membership_plan AS UNSIGNED) `;
  const listWhere = filters.join(" AND ");
  const fields = `u.user_id AS id,u.company_id,u.fname,u.lname,u.email,u.mobile,
    u.user_company,u.website,u.country,u.state,u.city,u.address,u.zipcode,
    u.is_seller,u.is_delete,u.is_complete,u.is_approve,u.status,u.elcina_member,u.is_trading,
    u.created_at,u.updated_at,u.approve_date,ci.organization_name,ci.organization_slug,
    ci.company_email,ci.company_website,ci.designation,ci.organization_quality_certification,
    ci.user_category,co.name AS country_name,st.name AS state_name,ct.name AS city_name,
    ca.name AS coreactivity_name,ac.name AS activity_name,mp.name AS membership_plan_name,
    (SELECT COUNT(*) FROM products p WHERE p.user_id=u.user_id AND p.is_delete=0) AS user_count`;
  const [totalRows] = await database.query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM users u WHERE ${totalWhere}`, baseBinds);
  const [filteredRows] = await database.query<RowDataPacket[]>(`SELECT COUNT(*) AS n ${from} WHERE ${listWhere}`, params);
  const [rows] = await database.query<RowDataPacket[]>(`SELECT ${fields} ${from} WHERE ${listWhere} ORDER BY ${sortColumn} ${direction}, u.user_id DESC LIMIT ? OFFSET ?`, [...params,limit,(page-1)*limit]);
  const totalRecords = Number(totalRows[0]?.n ?? 0);
  const filteredRecords = Number(filteredRows[0]?.n ?? 0);
  if (!Number.isSafeInteger(totalRecords) || !Number.isSafeInteger(filteredRecords) || totalRecords < 0 || filteredRecords < 0) return null;
  return { totalRecords, filteredRecords, data: rows.map(row => ({
    ...row, full_name: `${row.fname ?? ""} ${row.lname ?? ""}`.trim(),
    getStatus: Number(row.status) === 1 ? "Active" : "Inactive",
    getApproved: Number(row.is_approve) === 1 ? "Approved" : "Not Approved",
    country_name: row.country_name ?? "NA", state_name: row.state_name ?? "NA", city_name: row.city_name ?? "NA",
    coreactivity_name: row.coreactivity_name ?? "NA", activity_name: row.activity_name ?? "NA",
    category_name: null, sub_category_name: null,
    membership_plan_name: row.membership_plan_name ?? "NA", user_count: Number(row.user_count ?? 0),
    is_sourcing_interest: kind === "buyers" ? undefined : null,
  })) };
}
