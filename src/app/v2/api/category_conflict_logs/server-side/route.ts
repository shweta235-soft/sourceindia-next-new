import type { NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2';
import { localAccountDatabase } from '@/lib/localAccountDatabase';
import { authorizedAdminFaq } from '@/lib/localAdminFaqAuth';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type ConflictRow = RowDataPacket & { id:number; uuid:string; source_module:string; conflict_module:string; conflict_flow:string; conflict_name:string; created_at:Date|string; updated_at:Date|string };
const json = (body:unknown,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
/** Legacy Express GET /v2/api/category_conflict_logs/server-side; no mutation. */
export async function GET(req:NextRequest) {
  // Category conflict diagnostics are admin-only even though older Express exposes an unauthenticated route.
  if (!authorizedAdminFaq(req)) return json({message:'Admin session required.'},401);
  const q=req.nextUrl.searchParams;
  const pageText=q.get('page')??'1', limitText=q.get('limit')??'25';
  if(!/^[1-9]\d*$/.test(pageText)|| !/^[1-9]\d*$/.test(limitText)) return json({message:'Invalid pagination.'},400);
  const page=Number(pageText), limit=Number(limitText);
  if(!Number.isSafeInteger(page)||!Number.isSafeInteger(limit)||limit>100) return json({message:'Invalid pagination.'},400);
  const offset=(page-1)*limit;
  if(!Number.isSafeInteger(offset)||offset>1000000) return json({message:'Invalid pagination.'},400);
  const search=(q.get('search')??'').trim();
  if(search.length>200) return json({message:'Invalid search.'},400);
  const db=localAccountDatabase();
  if(!db) return json({message:'Local database unavailable.'},503);
  const where=search?' WHERE (source_module LIKE ? OR conflict_module LIKE ? OR conflict_flow LIKE ? OR conflict_name LIKE ?)':'';
  const pattern='%'+search.replace(/[\%_]/g,'\\$&')+'%';
  const args=search?Array(4).fill(pattern):[];
  try {
    const [totalRows]=await db.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM category_conflict_logs');
    const [filteredRows]=await db.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM category_conflict_logs'+where,args);
    const [rows]=await db.execute<ConflictRow[]>(
      'SELECT category_conflict_log_id AS id, uuid, source_module, conflict_module, conflict_flow, conflict_name, created_at, updated_at FROM category_conflict_logs'+where+' ORDER BY category_conflict_log_id DESC LIMIT ? OFFSET ?',
      [...args,limit,offset]
    );
    return json({data:rows,totalRecords:Number(totalRows[0]?.n??0),filteredRecords:Number(filteredRows[0]?.n??0)});
  } catch {
    return json({message:'Unable to load category conflict logs.'},500);
  }
}
