import { localAccountDatabase } from '@/lib/localAccountDatabase';
import type { RowDataPacket } from 'mysql2/promise';
export const runtime = 'nodejs';
export async function GET(req: Request) {
  const marker = process.env.QA268_MARKER;
  const dbName = process.env.DB_NAME ?? '';
  if (process.env.NODE_ENV !== 'development' || !marker || !/^sourceindia_qa_[a-f0-9]{12}$/.test(dbName) || new URL(req.url).port !== '3001' || req.headers.get('x-qa268-marker') !== marker) return new Response(null,{status:404});
  const db = localAccountDatabase();
  if (!db) return new Response(null,{status:503});
  try { const [rows] = await db.query<RowDataPacket[]>('SELECT DATABASE() AS db'); return Response.json({isolated:rows[0]?.db === dbName,database:rows[0]?.db},{headers:{'Cache-Control':'no-store'}}); } catch { return new Response(null,{status:503}); }
}