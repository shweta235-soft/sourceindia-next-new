/** BULK173 — native Roles writes, mirroring legacy rolesController.js field and response contracts.
 * All write paths are disabled by default and restricted to an isolated, local QA database.
 * Existing BULK119 GET routes are not modified by this service.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {PoolConnection} from 'mysql2/promise';
import type {RowDataPacket,ResultSetHeader} from 'mysql2';
import {randomUUID} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {adminFaqSameOrigin} from '@/lib/localAdminFaqAuth';

type Body = Record<string,unknown>;
type RoleRow=RowDataPacket & {id:number;uuid:string;name:string;ticket_category:number;status:number;is_delete:number;created_at:Date;updated_at:Date};
const roleColumns='role_id AS id,uuid,name,ticket_category,status,is_delete,created_at,updated_at';
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const fail=(status:number,message:string)=>json({message},status);
const parseId=(v:unknown):number|null=>{
 const raw=typeof v==='string'?v:typeof v==='number'?String(v):'';
 if(!/^[1-9]\d{0,14}$/.test(raw))return null;
 const n=Number(raw);return Number.isSafeInteger(n)?n:null;
};
const enabled=():boolean=>{
 if(productionWritesEnabled())return true;

 const host=(process.env.DB_HOST??'').trim().toLowerCase();
 const name=(process.env.DB_NAME??'').trim();
 return process.env.NODE_ENV!=='production'
  && process.env.BULK173_ROLES_WRITES_ENABLED==='true'
  && process.env.BULK173_QA_DATA_ACK==='I_ACCEPT_QA_WRITES'
  && ['127.0.0.1','localhost','::1'].includes(host)
  && /(^|[_-])(qa|test|sandbox)([_-]|$)/i.test(name);
};
const adminId=(req:NextRequest):number|null=>{
 const s=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
 return s?parseId(s.id):null;
};
async function readBody(req:NextRequest):Promise<Body|null>{
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??''))return null;
 const length=req.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>16384))return null;
 try{
  const raw=await req.text();if(raw.length>16384)return null;
  const value:unknown=JSON.parse(raw);
  return value&&typeof value==='object'&&!Array.isArray(value)?value as Body:null;
 }catch{return null;}
}
function parseRoleFields(body:Body,create:boolean):{name:string;ticket_category:number;status:number}|null{
 if(Object.keys(body).some(key=>!['name','ticket_category','status'].includes(key)))return null;
 if(typeof body.name!=='string'||!body.name.trim()||body.name.trim().length>255||/[\x00-\x1f]/.test(body.name))return null;
 const category=parseId(body.ticket_category);
 if(category===null)return null;
 const status=body.status===undefined&&create?1:body.status;
 if(status!==0&&status!==1)return null;
 return {name:body.name.trim(),ticket_category:category,status:status as number};
}
async function lockedRole(conn:PoolConnection,id:number):Promise<RoleRow|null>{
 const [rows]=await conn.query<RoleRow[]>(`SELECT ${roleColumns} FROM roles WHERE role_id=? LIMIT 1 FOR UPDATE`,[id]);
 return rows[0]??null;
}
async function role(conn:PoolConnection,id:number):Promise<RoleRow|null>{
 const [rows]=await conn.query<RoleRow[]>(`SELECT ${roleColumns} FROM roles WHERE role_id=? LIMIT 1`,[id]);
 return rows[0]??null;
}
/** Admin authorization is checked against the local DB under the same transaction as the mutation. */
async function activeAdmin(conn:PoolConnection,id:number):Promise<boolean>{
 const [rows]=await conn.query<RowDataPacket[]>(`SELECT admin_id FROM admins WHERE admin_id=? AND status=1 LIMIT 1`,[id]);
 return rows.length>0;
}
export async function bulk173RolesWrite(req:NextRequest,action:'create'|'update'|'delete'|'delete-selected'|'status',rawId?:string):Promise<Response>{
 const admin=adminId(req);
 if(admin===null)return fail(401,'Admin session required.');
 if(!adminFaqSameOrigin(req))return fail(403,'Same-origin request required.');
 if(!enabled())return fail(403,'Roles writes disabled outside isolated QA database.');
 const roleId=action==='create'||action==='delete-selected'?null:parseId(rawId);
 if(action!=='create'&&action!=='delete-selected'&&roleId===null)return fail(400,'Invalid role identifier.');
 const body=action==='delete'?null:await readBody(req);
 if(action!=='delete'&&!body)return fail(400,'Valid JSON object required.');
 let fields:ReturnType<typeof parseRoleFields>|null=null;
 let statusValue:number|null=null;
 let ids:number[]=[];
 if(action==='create'||action==='update'){
  fields=parseRoleFields(body!,action==='create');
  if(!fields)return fail(400,'name, ticket_category and status must be valid.');
 }else if(action==='status'){
  if(Object.keys(body!).some(k=>k!=='status')||(body!.status!==0&&body!.status!==1))
   return fail(400,'Invalid status. Use 1 (Active) or 0 (Deactive).');
  statusValue=body!.status as number;
 }else if(action==='delete-selected'){
  if(Object.keys(body!).some(k=>k!=='ids')||!Array.isArray(body!.ids)||body!.ids.length<1||body!.ids.length>100)
   return fail(400,'Please provide an array of IDs to delete (1-100).');
  const parsed=(body!.ids as unknown[]).map(parseId);
  if(parsed.some(id=>id===null))return fail(400,'Invalid role IDs.');
  ids=[...new Set(parsed as number[])];
 }
 const db=localAccountDatabase();if(!db)return fail(503,'Local database not configured.');
 const conn=await db.getConnection().catch(()=>null);
 if(!conn)return fail(503,'QA database unavailable.');
 let transaction=false;
 try{
  await conn.beginTransaction();transaction=true;
  if(!await activeAdmin(conn,admin)){
   await conn.rollback();transaction=false;return fail(403,'Admin account not active.');
  }
  if(action==='create'||action==='update'){
   const payload=fields!;
   const [categories]=await conn.query<RowDataPacket[]>(`SELECT ticket_category_id FROM ticket_categories WHERE ticket_category_id=? LIMIT 1`,[payload.ticket_category]);
   if(!categories.length){await conn.rollback();transaction=false;return fail(400,'Ticket category not found.');}
   if(action==='create'){
    const [created]=await conn.query<ResultSetHeader>(`INSERT INTO roles (uuid,name,ticket_category,status,is_delete,created_at,updated_at) VALUES (?,?,?,?,0,NOW(),NOW())`,[randomUUID(),payload.name,payload.ticket_category,payload.status]);
    const result=await role(conn,created.insertId);
    await conn.commit();transaction=false;return json({message:'Roles created',roles:result},201);
   }
   const current=await lockedRole(conn,roleId!);
   if(!current){await conn.rollback();transaction=false;return fail(404,'Roles not found');}
   await conn.query<ResultSetHeader>(`UPDATE roles SET name=?,ticket_category=?,status=?,updated_at=NOW() WHERE role_id=?`,[payload.name,payload.ticket_category,payload.status,roleId]);
   const result=await role(conn,roleId!);
   await conn.commit();transaction=false;return json({message:'Roles updated',roles:result});
  }
  if(action==='status'){
   const current=await lockedRole(conn,roleId!);
   if(!current){await conn.rollback();transaction=false;return fail(404,'Roles not found');}
   await conn.query<ResultSetHeader>(`UPDATE roles SET status=?,updated_at=NOW() WHERE role_id=?`,[statusValue,roleId]);
   const result=await role(conn,roleId!);
   await conn.commit();transaction=false;return json({message:'Status updated',roles:result});
  }
  if(action==='delete'){
   const current=await lockedRole(conn,roleId!);
   if(!current){await conn.rollback();transaction=false;return fail(404,'Roles not found');}
   await conn.query<ResultSetHeader>(`DELETE FROM roles WHERE role_id=?`,[roleId]);
   await conn.commit();transaction=false;return json({message:'Roles deleted successfully'});
  }
  const placeholders=ids.map(()=>'?').join(',');
  const [found]=await conn.query<RowDataPacket[]>(`SELECT role_id FROM roles WHERE role_id IN (${placeholders}) FOR UPDATE`,ids);
  if(!found.length){await conn.rollback();transaction=false;return fail(404,'No roles found with the given IDs.');}
  const actualIds=found.map(r=>Number(r.role_id));
  await conn.query<ResultSetHeader>(`DELETE FROM roles WHERE role_id IN (${actualIds.map(()=>'?').join(',')})`,actualIds);
  await conn.commit();transaction=false;return json({message:`${found.length} roles deleted successfully.`});
 }catch{
  if(transaction)try{await conn.rollback();}catch{}
  return fail(409,'Roles mutation failed or linked records prevent deletion.');
 }finally{conn.release();}
}
