/** BULK253: Admin-scoped product list actions; no hard delete or bearer bypass. */
import type { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { localAccountDatabase } from "@/lib/localAccountDatabase";
import { productionWritesEnabled } from "@/lib/sourceindiaProductionWrites";
import { productStatus, productApproval, productDeleteStatus } from "@/lib/localBulk189ProductWrites";
import { bulkDelete } from "@/lib/localBulk188Products";

export const runtime = "nodejs";
const fail = (message: string, status: number) => Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });

async function authorize(req: NextRequest): Promise<Response | null> {
  const session = readAdminSession(req.cookies.get(adminSessionCookie)?.value);
  if (!session || !/^[1-9]\d{0,14}$/.test(session.id)) return fail("Admin login required.", 401);
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin || req.headers.get("sec-fetch-site") === "cross-site")
    return fail("Same-origin Admin request required.", 403);
  if (!productionWritesEnabled()) return fail("Product writes are disabled for this environment.", 403);
  const db = localAccountDatabase();
  if (!db) return fail("Local database unavailable.", 503);
  try {
    const [admin] = await db.execute<RowDataPacket[]>(`SELECT a.admin_id FROM admins a
      LEFT JOIN roles r ON r.role_id=a.role
      WHERE a.admin_id=? AND a.status=1 AND LOWER(TRIM(r.name))='admin' LIMIT 1`, [session.id]);
    if (!admin.length) return fail("Active Admin role required.", 403);
  } catch { return fail("Admin authorization unavailable.", 503); }
  return null;
}

export async function PATCH(req: NextRequest): Promise<Response> {
  const blocked = await authorize(req);
  if (blocked) return blocked;
  const kind = req.nextUrl.searchParams.get("kind");
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!/^[1-9]\d{0,9}$/.test(id)) return fail("Invalid product ID.", 400);
  if (kind === "status") return productStatus(req, id);
  if (kind === "approve") return productApproval(req, id);
  if (kind === "delete" || kind === "restore") return productDeleteStatus(req, id);
  return fail("Unsupported product action.", 400);
}

export async function DELETE(req: NextRequest): Promise<Response> {
  const blocked = await authorize(req);
  if (blocked) return blocked;
  if (req.nextUrl.searchParams.get("kind") !== "delete-selected" || req.nextUrl.searchParams.has("id"))
    return fail("Unsupported bulk product action.", 400);
  return bulkDelete(req); // soft delete only, original QA/production gate retained
}
