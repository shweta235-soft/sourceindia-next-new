/** BULK253: Admin-only company choices for the Product filter, including draft companies. */
import type { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { localAccountDatabase } from "@/lib/localAccountDatabase";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "Vary": "Cookie", "X-Content-Type-Options": "nosniff" };
const fail = (message: string, status: number) => Response.json({ message }, { status, headers });

export async function GET(req: NextRequest): Promise<Response> {
  if ([...req.nextUrl.searchParams.keys()].length) return fail("Unsupported company filter.", 400);
  const session = readAdminSession(req.cookies.get(adminSessionCookie)?.value);
  if (!session || !/^[1-9]\d{0,14}$/.test(session.id)) return fail("Admin login required.", 401);
  const db = localAccountDatabase();
  if (!db) return fail("Local database unavailable.", 503);
  try {
    const [admin] = await db.execute<RowDataPacket[]>(`SELECT a.admin_id FROM admins a
      LEFT JOIN roles r ON r.role_id=a.role
      WHERE a.admin_id=? AND a.status=1 AND LOWER(TRIM(r.name))='admin' LIMIT 1`, [session.id]);
    if (!admin.length) return fail("Active Admin role required.", 403);
    const [companies] = await db.execute<RowDataPacket[]>(`SELECT ci.company_id AS id, ci.organization_name
      FROM company_info ci WHERE ci.is_delete=0 AND EXISTS
        (SELECT 1 FROM products p WHERE p.company_id=ci.company_id)
      ORDER BY ci.organization_name ASC, ci.company_id ASC LIMIT 5000`);
    return Response.json(companies.map(row => ({ id: Number(row.id), organization_name: String(row.organization_name ?? "") })), { headers });
  } catch {
    return fail("Product company options unavailable.", 503);
  }
}
