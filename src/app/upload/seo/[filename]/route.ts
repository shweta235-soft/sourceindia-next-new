/** BULK258: serve only DB-linked, locally created SEO images (never arbitrary filesystem paths). */
import { isAbsolute, join, resolve, sep } from "node:path";
import { readFile, realpath, stat } from "node:fs/promises";
import type { RowDataPacket } from "mysql2/promise";
import { localAccountDatabase } from "@/lib/localAccountDatabase";
export const runtime = "nodejs";
const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  if (!/^si190-[a-f0-9]{32}\.(png|jpg|jpeg|webp)$/.test(filename)) return missing();
  const rootInput = (process.env.SOURCEINDIA_UPLOAD_ROOT || process.env.BULK190_QA_UPLOAD_ROOT || "").trim();
  if (!isAbsolute(rootInput)) return missing();
  const root = resolve(rootInput), project = resolve(process.cwd());
  if (root.length < 12 || root === project || root.startsWith(project + sep) || root === resolve("/")) return missing();
  const path = `upload/seo/${filename}`;
  const db = localAccountDatabase();
  if (!db) return missing();
  try {
    const [rows] = await db.execute<RowDataPacket[]>("SELECT seo_page_id FROM seo_pages WHERE meta_image=? LIMIT 1", [path]);
    if (!rows.length) return missing();
    const rootReal = await realpath(root);
    const fileReal = await realpath(join(root, "upload", "seo", filename));
    if (!fileReal.startsWith(rootReal + sep)) return missing();
    const info = await stat(fileReal);
    if (!info.isFile() || info.size < 1 || info.size > 5 * 1024 * 1024) return missing();
    const bytes = await readFile(fileReal);
    const ext = filename.slice(filename.lastIndexOf(".")).toLowerCase();
    const contentType = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
    return new Response(new Uint8Array(bytes), { status: 200, headers: {
      "Content-Type": contentType, "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=3600",
    }});
  } catch { return missing(); }
}