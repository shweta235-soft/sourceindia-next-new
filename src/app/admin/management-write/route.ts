/** BULK250: Cookie-scoped Admin management write gateway. Never use a public bearer token. */
import type { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { localAccountDatabase } from "@/lib/localAccountDatabase";
import { productionWritesEnabled } from "@/lib/sourceindiaProductionWrites";
import { createSubAdmin, updateSubAdmin, deleteSubAdmin, deleteSelectedSubAdmin, updateSubAdminStatus } from "@/lib/localBulk150SubAdmin";
import { bulk173RolesWrite } from "@/lib/localBulk173RolesWrites";
export const runtime = "nodejs";
const reply = (message: string, status: number) => Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
async function handler(req: NextRequest) {
  const session = readAdminSession(req.cookies.get(adminSessionCookie)?.value);
  if (!session) return reply("Admin login required.", 401);
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin || req.headers.get("sec-fetch-site") === "cross-site")
    return reply("Same-origin Admin request required.", 403);
  if (!productionWritesEnabled()) return reply("Admin write operations are not enabled for this environment.", 403);
  const db = localAccountDatabase();
  if (!db) return reply("Local database is unavailable.", 503);
  try {
    const [rows] = await db.execute<RowDataPacket[]>(`SELECT a.admin_id FROM admins a
      LEFT JOIN roles r ON r.role_id=a.role
      WHERE a.admin_id=? AND a.status=1 AND LOWER(TRIM(r.name))='admin' LIMIT 1`, [session.id]);
    if (!rows.length) return reply("Only an active Admin can manage roles and sub admins.", 403);
  } catch { return reply("Admin permission check unavailable.", 503); }
  const kind = req.nextUrl.searchParams.get("kind");
  const op = req.nextUrl.searchParams.get("op") || "create";
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!/^[1-9]\d{0,9}$/.test(id) && !["create", "delete-selected"].includes(op)) return reply("Invalid record ID.", 400);
  if (kind === "sub_admin") {
    if (req.method === "POST" && op === "create") return createSubAdmin(req);
    if (req.method === "PUT" && op === "update") return updateSubAdmin(req, id);
    if (req.method === "PATCH" && op === "status") return updateSubAdminStatus(req, id);
    if (req.method === "DELETE" && op === "delete") return deleteSubAdmin(req, id);
    if (req.method === "POST" && op === "delete-selected") return deleteSelectedSubAdmin(req);
  }
  if (kind === "roles") {
    if (req.method === "POST" && op === "create") return bulk173RolesWrite(req, "create");
    if (req.method === "PUT" && op === "update") return bulk173RolesWrite(req, "update", id);
    if (req.method === "PATCH" && op === "status") return bulk173RolesWrite(req, "status", id);
    if (req.method === "DELETE" && op === "delete") return bulk173RolesWrite(req, "delete", id);
    if (req.method === "POST" && op === "delete-selected") return bulk173RolesWrite(req, "delete-selected");
  }
  return reply("Unsupported management action.", 405);
}
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
