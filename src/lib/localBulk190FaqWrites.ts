/** BULK190 QA-only mutations. Existing GET exports remain unchanged. */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import 'server-only';
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {randomUUID} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
type V=string|number|null;
type Row=RowDataPacket;
const out=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}});
const idOf=(v:unknown):number|null=>/^[1-9]\d{0,12}$/.test(String(v??''))&&Number.isSafeInteger(Number(v))?Number(v):null;
function guarded(req:NextRequest):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 const db=(process.env.DB_NAME??'').trim();const host=(process.env.DB_HOST??'').trim().toLowerCase();
 if(process.env.NODE_ENV==='production'||process.env.BULK190_WRITES_ENABLED!=='1'||process.env.BULK190_QA_DB_ACK!==db||!/(?:^|[-_])(qa|test|sandbox)(?:[-_]|$)/i.test(db)||!['localhost','127.0.0.1','::1'].includes(host))return out({message:'BULK190 mutations disabled outside isolated QA database'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return out({message:'Same-origin request required'},403);
 if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return out({message:'Admin session required'},401);
 return null;
}
async function json(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!req.headers.get('content-type')?.includes('application/json')||Number(req.headers.get('content-length')||0)>65536)return null;
 try{const obj:unknown=await req.json();return obj&&typeof obj==='object'&&!Array.isArray(obj)?obj as Record<string,unknown>:null;}catch{return null;}
}
const rows=async(c:PoolConnection,s:string,a:V[]=[]):Promise<Row[]>=>{const [r]=await c.execute<Row[]>(s,a);return r;};
const execute=async(c:PoolConnection,s:string,a:V[]=[]):Promise<ResultSetHeader>=>{const [r]=await c.execute<ResultSetHeader>(s,a);return r;};
const fail=(err:unknown)=>{console.error('BULK190 mutation failed',err instanceof Error?err.message:'unknown');return out({message:'Database operation failed'},500);};
async function transaction(fn:(c:PoolConnection)=>Promise<Response>):Promise<Response>{
 const db=localAccountDatabase();if(!db)return out({message:'Local QA database unavailable'},503);
 let c:PoolConnection|undefined;
 try{c=await db.getConnection();await c.beginTransaction();const result=await fn(c);if(result.status>=400){await c.rollback();return result;}await c.commit();return result;}
 catch(e){if(c)try{await c.rollback();}catch{}return fail(e);}finally{c?.release();}
}

export async function faqStatus(req:NextRequest,rawId:string,field:'status'|'is_delete'):Promise<Response>{
 const denied=guarded(req);if(denied)return denied;const id=idOf(rawId);if(!id)return out({message:'Invalid FAQ id'},400);
 const body=await json(req);if(!body)return out({message:'Invalid JSON body'},400);
 const value=body[field];if(value!==0&&value!==1)return out({message:field==='status'?'Invalid status. Use 1 (Active) or 0 (Deactive).':'Invalid delete status. Use 1 (Active) or 0 (Deactive).'},400);
 return transaction(async c=>{const [row]=await rows(c,'SELECT faq_id FROM faqs WHERE faq_id=? FOR UPDATE',[id]);if(!row)return out({message:field==='status'?'Faq not found':'Knowledge Center not found'},404);
  await execute(c,`UPDATE faqs SET ${field}=?,updated_at=NOW() WHERE faq_id=?`,[value,id]);const [faq]=await rows(c,'SELECT faq_id AS id,uuid,title,description,category,status,is_delete,created_at,updated_at FROM faqs WHERE faq_id=?',[id]);return out({message:field==='status'?'Status updated':'Knowledge Center is removed',faq});});
}
