/** BULK258: same-origin cookie-scoped Admin Content gateway. No anonymous/public write bypass. */
import type { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { localAccountDatabase } from "@/lib/localAccountDatabase";
import { productionWritesEnabled } from "@/lib/sourceindiaProductionWrites";
import { createSeo, updateSeo, deleteSeo } from "@/lib/localBulk190SeoWrites";
import { bulk167UpdatePage } from "@/lib/localBulk167PagesWrite";
import { createEmail, updateEmail, deleteEmail, cloneEmail } from "@/lib/localBulk142Emails";

export const runtime = "nodejs";
const reply = (message: string, status: number) => Response.json({ message }, {
  status, headers: { "Cache-Control": "no-store" },
});

async function handle(req: NextRequest): Promise<Response> {
  const session = readAdminSession(req.cookies.get(adminSessionCookie)?.value);
  if (!session) return reply("Admin login required.", 401);
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin || req.headers.get("sec-fetch-site") === "cross-site")
    return reply("Same-origin Admin request required.", 403);
  if (!productionWritesEnabled()) return reply("Content write operations are not enabled for this environment.", 403);
  const db = localAccountDatabase();
  if (!db) return reply("Local database unavailable.", 503);
  try {
    const [rows] = await db.execute<RowDataPacket[]>(`SELECT a.admin_id FROM admins a
      LEFT JOIN roles r ON r.role_id=a.role
      WHERE a.admin_id=? AND a.status=1 AND LOWER(TRIM(r.name))='admin' LIMIT 1`, [session.id]);
    if (!rows.length) return reply("Active Admin role required.", 403);
  } catch { return reply("Admin permission lookup unavailable.", 503); }

  const kind = req.nextUrl.searchParams.get("kind");
  const op = req.nextUrl.searchParams.get("op");
  const id = req.nextUrl.searchParams.get("id") || "";
  const validId = /^[1-9]\d{0,12}$/.test(id);
  if (kind === "seo") {
    if (op === "create" && req.method === "POST") return createSeo(req);
    if (!validId) return reply("Valid SEO ID required.", 400);
    if (op === "update" && req.method === "PUT") return updateSeo(req, id);
    if (op === "delete" && req.method === "DELETE") return deleteSeo(req, id);
  }
  if (kind === "page") {
    if (op === "update" && req.method === "PUT" && (id === "8" || id === "9"))
      return bulk167UpdatePage(req, id);
    return reply("Unsupported legal page action.", 405);
  }
  if (kind === "email") {
    if (op === "create" && req.method === "POST") return createEmail(req);
    if (op === "clone" && req.method === "POST" && validId) return cloneEmail(req);
    if (!validId) return reply("Valid email ID required.", 400);
    if (op === "update" && req.method === "PUT") return updateEmail(req, id);
    if (op === "delete" && req.method === "DELETE") return deleteEmail(req, id);
  }
  return reply("Unsupported content action.", 405);
}
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;