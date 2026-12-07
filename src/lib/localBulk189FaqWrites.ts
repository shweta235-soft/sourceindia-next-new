/** BULK189: native FAQs mutations, isolated QA database only. Original Express FAQ contracts. */
import {productionWritesEnabled, productionAdminWriteGate} from '@/lib/sourceindiaProductionWrites';
import 'server-only';
import type {NextRequest} from 'next/server';
import type {PoolConnection, RowDataPacket, ResultSetHeader} from 'mysql2/promise';
import {randomUUID} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie, readAdminSession} from '@/lib/adminSession';

type V=number|string|null;
type Row=RowDataPacket;
const answer=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const validId=(v:unknown):number|null=>/^[1-9]\d{0,12}$/.test(String(v??''))&&Number.isSafeInteger(Number(v))?Number(v):null;
const qa=(req:NextRequest):Response|null=>{
 if(productionWritesEnabled())return productionAdminWriteGate(req);
 const name=(process.env.DB_NAME??'').trim();const host=(process.env.DB_HOST??'').trim().toLowerCase();
 if(process.env.NODE_ENV==='production'||process.env.BULK189_WRITES_ENABLED!=='1'||process.env.BULK189_QA_DB_ACK!==name||!/(^|[_-])(qa|test|sandbox)([_-]|$)/i.test(name)||!['localhost','127.0.0.1','::1'].includes(host))return answer({message:'BULK189 mutations disabled outside isolated QA database'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return answer({message:'Same-origin request required'},403);
 if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return answer({message:'Admin session required'},401);
 return null;
};
async function data(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!req.headers.get('content-type')?.includes('application/json')||Number(req.headers.get('content-length')||0)>65536)return null;
 try{const p:unknown=await req.json();return p&&typeof p==='object'&&!Array.isArray(p)?p as Record<string,unknown>:null;}catch{return null;}
}
const query=async(c:PoolConnection,sql:string,vals:V[]=[]):Promise<Row[]>=>{const [r]=await c.execute<Row[]>(sql,vals);return r;};
const command=async(c:PoolConnection,sql:string,vals:V[]=[]):Promise<ResultSetHeader>=>{const [r]=await c.execute<ResultSetHeader>(sql,vals);return r;};
const fault=(err:unknown)=>{console.error('BULK189 FAQ DB operation failed',err instanceof Error?err.message:'Unknown');return answer({message:'FAQ service error'},500);};
function faqInput(p:Record<string,unknown>,patch=false):{values:Record<string,V>;error:string|null}{
 const fields=['title','description','category','status'] as const;
 if(Object.keys(p).some(k=>!(fields as readonly string[]).includes(k)))return {values:{},error:'Unsupported FAQ field'};
 if(!patch&&(!('title' in p)||!('description' in p)||!('category' in p)))return {values:{},error:'title, description and category are required'};
 const values:Record<string,V>={};
 for(const f of fields){if(!(f in p))continue;const v=p[f];
  if(f==='title'||f==='description'){
   if(typeof v!=='string'||!v.trim()||v.length>(f==='title'?255:20000))return {values:{},error:'Invalid '+f};values[f]=v.trim();
  }else if(f==='category'){
   const id=validId(v);if(!id)return {values:{},error:'Invalid category'};values[f]=id;
  }else{if(v!==0&&v!==1)return {values:{},error:'Invalid status. Use 1 or 0.'};values[f]=v;}
 }
 if(!patch&&!('status' in values))values.status=1;
 if(patch&&!Object.keys(values).length)return {values:{},error:'No FAQ fields supplied'};
 return {values,error:null};
}
async function categoryExists(c:PoolConnection,category:number):Promise<boolean>{
 const [r]=await query(c,'SELECT faqcategory_id FROM faqcategories WHERE faqcategory_id=? LIMIT 1',[category]);return Boolean(r);
}
async function faqById(c:PoolConnection,id:number,forUpdate=false):Promise<Row|null>{
 const [row]=await query(c,'SELECT faq_id AS id,uuid,title,description,category,status,is_delete,created_at,updated_at FROM faqs WHERE faq_id=? LIMIT 1'+(forUpdate?' FOR UPDATE':''),[id]);return row??null;
}
export async function createFaq(req:NextRequest):Promise<Response>{
 const blocked=qa(req);if(blocked)return blocked;const p=await data(req);if(!p)return answer({message:'Invalid JSON body'},400);
 const {values,error}=faqInput(p);if(error)return answer({message:error},400);
 const db=localAccountDatabase();if(!db)return answer({message:'Local QA database unavailable'},503);
 let c:PoolConnection|undefined;
 try{c=await db.getConnection();await c.beginTransaction();
  if(!await categoryExists(c,values.category as number)){await c.rollback();return answer({message:'FAQ category not found'},400);}
  const result=await command(c,'INSERT INTO faqs(uuid,title,description,category,status,is_delete,created_at,updated_at) VALUES(?,?,?,?,?,0,NOW(),NOW())',[randomUUID(),values.title,values.description,values.category,values.status]);
  const faq=await faqById(c,result.insertId);await c.commit();return answer({message:'Faq created',faq},201);
 }catch(err){if(c)try{await c.rollback();}catch{}return fault(err);}finally{c?.release();}
}
export async function updateFaq(req:NextRequest,rawId:string):Promise<Response>{
 const blocked=qa(req);if(blocked)return blocked;const id=validId(rawId);if(!id)return answer({message:'Invalid FAQ id'},400);
 const p=await data(req);if(!p)return answer({message:'Invalid JSON body'},400);
 const {values,error}=faqInput(p,true);if(error)return answer({message:error},400);
 const db=localAccountDatabase();if(!db)return answer({message:'Local QA database unavailable'},503);
 let c:PoolConnection|undefined;
 try{c=await db.getConnection();await c.beginTransaction();
  if(!await faqById(c,id,true)){await c.rollback();return answer({message:'Faq not found'},404);}
  if(values.category&&!await categoryExists(c,values.category as number)){await c.rollback();return answer({message:'FAQ category not found'},400);}
  const keys=Object.keys(values);await command(c,`UPDATE faqs SET ${keys.map(k=>k+'=?').join(',')},updated_at=NOW() WHERE faq_id=?`,[...keys.map(k=>values[k]),id]);
  const faq=await faqById(c,id);await c.commit();return answer({message:'Faq updated',faq});
 }catch(err){if(c)try{await c.rollback();}catch{}return fault(err);}finally{c?.release();}
}
export async function deleteFaq(req:NextRequest,rawId:string):Promise<Response>{
 const blocked=qa(req);if(blocked)return blocked;const id=validId(rawId);if(!id)return answer({message:'Invalid FAQ id'},400);
 const db=localAccountDatabase();if(!db)return answer({message:'Local QA database unavailable'},503);
 let c:PoolConnection|undefined;
 try{c=await db.getConnection();await c.beginTransaction();
  if(!await faqById(c,id,true)){await c.rollback();return answer({message:'Faq not found'},404);}
  await command(c,'DELETE FROM faqs WHERE faq_id=?',[id]);await c.commit();return answer({message:'Faq deleted successfully'});
 }catch(err){if(c)try{await c.rollback();}catch{}return fault(err);}finally{c?.release();}
}
export async function deleteSelectedFaq(req:NextRequest):Promise<Response>{
 const blocked=qa(req);if(blocked)return blocked;const p=await data(req);if(!p)return answer({message:'Invalid JSON body'},400);
 if(!Array.isArray(p.ids)||p.ids.length===0||p.ids.length>100)return answer({message:'Please provide an array of IDs to update.'},400);
 const ids=p.ids.map(validId);if(ids.some(x=>x===null))return answer({message:'Invalid FAQ IDs'},400);
 const unique=[...new Set(ids as number[])];const db=localAccountDatabase();if(!db)return answer({message:'Local QA database unavailable'},503);
 let c:PoolConnection|undefined;
 try{c=await db.getConnection();await c.beginTransaction();
  const list=await query(c,`SELECT faq_id FROM faqs WHERE faq_id IN (${unique.map(()=>'?').join(',')}) AND is_delete=0 FOR UPDATE`,unique);
  if(!list.length){await c.rollback();return answer({message:'No knowledge center found with the given IDs.'},404);}
  await command(c,`UPDATE faqs SET is_delete=1,updated_at=NOW() WHERE faq_id IN (${unique.map(()=>'?').join(',')})`,unique);
  await c.commit();return answer({message:`${list.length} knowledge center marked as deleted.`});
 }catch(err){if(c)try{await c.rollback();}catch{}return fault(err);}finally{c?.release();}
}
