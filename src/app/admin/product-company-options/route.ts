/** BULK263 private Admin company selector. The public products/companies route
 * intentionally does not expose companies with unapproved member users.
 * Legacy is_approve=2 means skip the member-approval predicate, NOT public access.
 */
import { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2";
import { localAccountDatabase } from "@/lib/localAccountDatabase";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";

export const runtime = "nodejs";
const reply = (data: unknown, status = 200) => Response.json(data, {
  status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
});
export async function GET(request: NextRequest): Promise<Response> {
  if (!readAdminSession(request.cookies.get(adminSessionCookie)?.value)) return reply({ message: "Admin session required" }, 401);
  const params = request.nextUrl.searchParams;
  if ([...params.keys()].some(key => key !== "is_approve" || params.getAll(key).length !== 1)) return reply({ message: "Invalid company filter" }, 400);
  const approval = params.get("is_approve") ?? "1";
  if (approval !== "1" && approval !== "2") return reply({ message: "Invalid company approval filter" }, 400);
  const db = localAccountDatabase();
  if (!db) return reply({ message: "Local database unavailable" }, 503);
  try {
    const [rows] = await db.execute<RowDataPacket[]>(
      `SELECT ci.company_id AS id, ci.organization_name
       FROM company_info ci
       WHERE ci.is_delete=0
         AND EXISTS (SELECT 1 FROM users u
           WHERE u.company_id=ci.company_id AND u.is_delete=0 AND u.status=1
             AND (?=2 OR u.is_approve=1))
       ORDER BY ci.organization_name ASC, ci.company_id ASC LIMIT 5000`,
      [approval === "2" ? 2 : 1],
    );
    return reply({ data: rows.map(row => ({ id: row.id, organization_name: row.organization_name })) });
  } catch {
    return reply({ message: "Admin company options unavailable" }, 503);
  }
}
