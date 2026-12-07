/** BULK250: Cookie-scoped Admin Buyer save gateway. No anonymous create or seller ownership bypass. */
import type { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { localAccountDatabase } from "@/lib/localAccountDatabase";
import { productionWritesEnabled } from "@/lib/sourceindiaProductionWrites";
import { bulk169CreateBuyer, bulk169UpdateBuyer } from "@/lib/localBulk169BuyersWrites";
export const runtime = "nodejs";
const reply = (message: string, status: number) => Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
async function gate(req: NextRequest): Promise<Response | null> {
  const session = readAdminSession(req.cookies.get(adminSessionCookie)?.value);
  if (!session) return reply("Admin login required.", 401);
  if (!req.headers.get("origin") || req.headers.get("origin") !== new URL(req.url).origin
    || req.headers.get("sec-fetch-site") === "cross-site") return reply("Same-origin Admin request required.", 403);
  if (!productionWritesEnabled()) return reply("Admin write operations are disabled for this environment.", 403);
  const db = localAccountDatabase();
  if (!db) return reply("Local database unavailable.", 503);
  try {
    const [rows] = await db.execute<RowDataPacket[]>(`SELECT a.admin_id FROM admins a LEFT JOIN roles r ON r.role_id=a.role
      WHERE a.admin_id=? AND a.status=1 AND LOWER(TRIM(r.name))='admin' LIMIT 1`, [session.id]);
    if (!rows.length) return reply("Active Admin role required.", 403);
  } catch { return reply("Admin permission check unavailable.", 503); }
  return null;
}
export async function POST(req: NextRequest) {
  const denied = await gate(req);
  return denied || bulk169CreateBuyer(req);
}
export async function PUT(req: NextRequest) {
  const denied = await gate(req);
  if (denied) return denied;
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!/^[1-9]\d{0,9}$/.test(id)) return reply("Invalid buyer ID.", 400);
  return bulk169UpdateBuyer(req, id);
}
