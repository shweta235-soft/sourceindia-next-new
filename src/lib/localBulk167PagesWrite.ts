/** BULK167: pages PUT. No writes without an isolated QA database and admin session. */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type { NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2';
import { authorizedAdminFaq, adminFaqSameOrigin } from '@/lib/localAdminFaqAuth';
import { localAccountDatabase } from '@/lib/localAccountDatabase';

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const idFrom=(raw:string)=>/^[1-9]\d{0,14}$/.test(raw)&&Number.isSafeInteger(Number(raw))?Number(raw):null;
const hostOk=(s:string)=>/^(localhost|127\.0\.0\.1|::1|\[::1\])$/i.test(s);
export function bulk167QaGate(){
 if(productionWritesEnabled())return true;

 const host=(process.env.DB_HOST??'').trim();
 const database=(process.env.DB_NAME??'').trim();
 return process.env.NODE_ENV!=='production' &&
 process.env.BULK167_PAGES_WRITES_ENABLED==='true' &&
 hostOk(host) && /(?:^|[_-])(qa|test|sandbox)(?:$|[_-])/i.test(database) &&
 database.length<=128 && database.length>0;
}
export async function bulk167UpdatePage(req:NextRequest,rawId:string):Promise<Response>{
 if(!authorizedAdminFaq(req))return reply({message:'Admin session required.'},401);
 if(!adminFaqSameOrigin(req))return reply({message:'Origin mismatch.'},403);
 if(!bulk167QaGate())return reply({message:'Page writes disabled outside isolated QA.'},403);
 const id=idFrom(rawId);if(id===null)return reply({message:'Invalid page id.'},400);
 if(!/^application\/json(?:\s*;|\s*$)/i.test(req.headers.get('content-type')??''))return reply({message:'JSON required.'},415);
 const len=req.headers.get('content-length');if(len&&(!/^\d+$/.test(len)||Number(len)>1048576))return reply({message:'Request too large.'},413);
 let data:unknown;
 try{const raw=await req.text();if(raw.length>1048576)return reply({message:'Request too large.'},413);data=JSON.parse(raw);}catch{return reply({message:'Invalid JSON.'},400);}
 if(!data||typeof data!=='object'||Array.isArray(data))return reply({message:'Invalid body.'},400);
 const body=data as Record<string,unknown>;
 if(typeof body.title!=='string'||typeof body.description!=='string'||body.title.length===0||body.title.length>255||body.description.length===0||body.description.length>65535)return reply({message:'Invalid title or description.'},400);
 const db=localAccountDatabase();if(!db)return reply({message:'Local database not configured.'},503);
 let connection;
 try{
  connection=await db.getConnection();await connection.beginTransaction();
  const [existing]=await connection.execute<RowDataPacket[]>('SELECT page_id FROM pages WHERE page_id=? FOR UPDATE',[id]);
  if(!existing.length){await connection.rollback();return reply({message:'Pages not found'},404);}
  await connection.execute('UPDATE pages SET title=?,description=?,updated_at=NOW() WHERE page_id=?',[body.title,body.description,id]);
  const [rows]=await connection.execute<RowDataPacket[]>('SELECT page_id AS id,uuid,title,description,is_edit,meta_title,meta_keyword,meta_description,is_delete,created_at,updated_at FROM pages WHERE page_id=? LIMIT 1',[id]);
  await connection.commit();return reply({message:'Pages updated',pages:rows[0]});
 }catch{
  if(connection){try{await connection.rollback();}catch{}}
  return reply({message:'Page update unavailable.'},503);
 }finally{connection?.release();}
}
