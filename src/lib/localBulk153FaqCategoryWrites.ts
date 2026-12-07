/** BULK153: FAQ Categories writes. Legacy: faqCategoryController.js.
 * Native GET handlers from BULK118 remain untouched. Database writes default to DENY.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {randomUUID,timingSafeEqual} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const unavailable=()=>reply({error:'Local database unavailable'},503);
const notFound=()=>reply({message:'Faq Category not found'},404);
const idOf=(id:string)=>/^[1-9]\d{0,14}$/.test(id)&&Number.isSafeInteger(Number(id))?Number(id):null;

/** Protect original data: a separate loopback QA database AND secret are mandatory. */
export function faqCategoryQaGate(req:NextRequest,env:NodeJS.ProcessEnv=process.env){
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 if(env.NODE_ENV==='production'||env.SOURCEINDIA_FAQ_CATEGORIES_QA_WRITES_ENABLED!=='1')return reply({message:'FAQ category writes disabled.'},403);
 const dbName=env.DB_NAME??'',qaName=env.SOURCEINDIA_FAQ_CATEGORIES_QA_DB_NAME??'',host=(env.DB_HOST??'').toLowerCase();
 if(!dbName||dbName!==qaName||!/(?:^|_)(qa|test|sandbox)(?:_|$)/i.test(dbName)||!['127.0.0.1','localhost','::1'].includes(host))return reply({message:'Isolated QA database required.'},403);
 const expected=env.SOURCEINDIA_FAQ_CATEGORIES_QA_TOKEN??'',auth=req.headers.get('authorization')??'',received=auth.startsWith('Bearer ')?auth.slice(7):'';
 if(expected.length<32||Buffer.byteLength(expected)!==Buffer.byteLength(received)||!timingSafeEqual(Buffer.from(expected),Buffer.from(received)))return reply({message:'QA authorization required.'},401);
 const origin=req.headers.get('origin');if(origin){try{if(new URL(origin).origin!==new URL(req.url).origin)return reply({message:'Origin denied.'},403);}catch{return reply({message:'Origin denied.'},403);}}
 return null;
}

async function body(req:NextRequest,kind:'create'|'update'|'status'){
 const length=Number(req.headers.get('content-length')??0);if(!Number.isFinite(length)||length>8192)return {error:reply({message:'Request too large'},413)} as const;
 if(!(req.headers.get('content-type')??'').toLowerCase().includes('application/json'))return {error:reply({message:'Expected JSON'},415)} as const;
 let value:unknown;try{value=await req.json();}catch{return {error:reply({message:'Invalid JSON'},400)} as const;}
 if(!value||typeof value!=='object'||Array.isArray(value))return {error:reply({message:'Invalid JSON object'},400)} as const;
 const record=value as Record<string,unknown>;
 if(kind==='status'){
  if(record.status!==0&&record.status!==1)return {error:reply({message:'Invalid status. Use 1 (Active) or 0 (Deactive).'},400)} as const;
  return {data:{status:record.status as number}} as const;
 }
 if(typeof record.name!=='string'||!record.name.trim()||record.name.length>255||record.status!==0&&record.status!==1)return {error:reply({message:'Invalid FAQ category data'},400)} as const;
 return {data:{name:record.name.trim(),status:record.status as number}} as const;
}

interface Faq extends RowDataPacket{id:number;uuid:string;name:string;status:number;created_at:Date|null;updated_at:Date|null}
const select='SELECT faqcategory_id AS id,uuid,name,status,created_at,updated_at FROM faqcategories WHERE faqcategory_id=? LIMIT 1';
const read=async(c:PoolConnection,id:number)=>{const [rows]=await c.execute<Faq[]>(select,[id]);return rows[0]??null;};
async function transaction(fn:(c:PoolConnection)=>Promise<Response>){const db=localAccountDatabase();if(!db)return unavailable();let conn:PoolConnection|undefined;try{conn=await db.getConnection();await conn.beginTransaction();const result=await fn(conn);if(result.status>=400)await conn.rollback();else await conn.commit();return result;}catch{if(conn)await conn.rollback().catch(()=>{});return unavailable();}finally{conn?.release();}}

export async function createFaqCategory(req:NextRequest){
 const denied=faqCategoryQaGate(req);if(denied)return denied;const parsed=await body(req,'create');if('error'in parsed)return parsed.error;
 return transaction(async c=>{
  const [result]=await c.execute<ResultSetHeader>('INSERT INTO faqcategories (uuid,name,status,created_at,updated_at) VALUES (?,?,?,NOW(),NOW())',[randomUUID(),parsed.data.name,parsed.data.status]);
  return reply({message:'Faq Category created',faqCategory:await read(c,result.insertId)},201);
 });
}
export async function updateFaqCategory(req:NextRequest,raw:string){
 const denied=faqCategoryQaGate(req);if(denied)return denied;const id=idOf(raw);if(id===null)return notFound();const parsed=await body(req,'update');if('error'in parsed)return parsed.error;
 return transaction(async c=>{
  const [existing]=await c.execute<Faq[]>(select.replace('LIMIT 1','LIMIT 1 FOR UPDATE'),[id]);if(!existing.length)return notFound();
  await c.execute('UPDATE faqcategories SET name=?,status=?,updated_at=NOW() WHERE faqcategory_id=?',[parsed.data.name,parsed.data.status,id]);
  return reply({message:'Faq Category updated',faqCategory:await read(c,id)});
 });
}
export async function deleteFaqCategory(req:NextRequest,raw:string){
 const denied=faqCategoryQaGate(req);if(denied)return denied;const id=idOf(raw);if(id===null)return notFound();
 return transaction(async c=>{
  const [existing]=await c.execute<Faq[]>(select.replace('LIMIT 1','LIMIT 1 FOR UPDATE'),[id]);if(!existing.length)return notFound();
  await c.execute('DELETE FROM faqcategories WHERE faqcategory_id=?',[id]);
  return reply({message:'Faq Category deleted successfully'});
 });
}
export async function patchFaqCategoryStatus(req:NextRequest,raw:string){
 const denied=faqCategoryQaGate(req);if(denied)return denied;const id=idOf(raw);if(id===null)return notFound();const parsed=await body(req,'status');if('error'in parsed)return parsed.error;
 return transaction(async c=>{
  const [existing]=await c.execute<Faq[]>(select.replace('LIMIT 1','LIMIT 1 FOR UPDATE'),[id]);if(!existing.length)return notFound();
  await c.execute('UPDATE faqcategories SET status=?,updated_at=NOW() WHERE faqcategory_id=?',[parsed.data.status,id]);
  return reply({message:'Status updated',faqCategory:await read(c,id)});
 });
}
