/** BULK252: Minimal read-only seller selector for Admin Product create/edit. */
import type { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { localAccountDatabase } from "@/lib/localAccountDatabase";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "Vary": "Cookie", "X-Content-Type-Options": "nosniff" };
const error = (message: string, status: number) => Response.json({ message }, { status, headers });

export async function GET(req: NextRequest): Promise<Response> {
  if ([...req.nextUrl.searchParams.keys()].length) return error("Unknown seller option filter.", 400);
  const session = readAdminSession(req.cookies.get(adminSessionCookie)?.value);
  if (!session || !/^[1-9]\d{0,14}$/.test(session.id)) return error("Admin login required.", 401);
  const pool = localAccountDatabase();
  if (!pool) return error("Local database unavailable.", 503);
  try {
    // Match the existing /admin/product-write role gate; never expose this list publicly.
    const [admins] = await pool.execute<RowDataPacket[]>(
      `SELECT a.admin_id FROM admins a LEFT JOIN roles r ON r.role_id=a.role
       WHERE a.admin_id=? AND a.status=1 AND LOWER(TRIM(r.name))='admin' LIMIT 1`, [session.id]);
    if (!admins.length) return error("Active Admin role required.", 403);
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT u.user_id AS id,
        COALESCE(NULLIF(TRIM(ci.organization_name), ''), NULLIF(TRIM(u.user_company), ''),
          NULLIF(TRIM(CONCAT_WS(' ', u.fname, u.lname)), ''), CONCAT('Seller #', u.user_id)) AS company_name
       FROM users u LEFT JOIN company_info ci ON ci.company_id=u.company_id
       WHERE u.is_seller=1 AND u.is_delete=0 AND u.status=1 AND u.is_complete=1
       ORDER BY u.user_id ASC LIMIT 2000`);
    return Response.json(rows.map((row) => ({ id: Number(row.id), company_name: String(row.company_name) })), { headers });
  } catch {
    return error("Seller options unavailable.", 503);
  }
}
