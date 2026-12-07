/** BULK179: Express Open Enquiries status flags and chat message writes.
 * All writes require explicit isolated QA DB, active admin session, origin and opt-in.
 */
import 'server-only';
import {productionWritesEnabled} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {RowDataPacket, ResultSetHeader} from 'mysql2/promise';
import {randomUUID} from 'node:crypto';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

type Action='home_status'|'delete_status'|'send-message';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const id=(raw:unknown)=>typeof raw==='string'&&/^[1-9]\d{0,14}$/.test(raw)&&Number.isSafeInteger(Number(raw))?Number(raw):null;
function writeGate(req:NextRequest):Response|null{
 const e=process.env,name=(e.DB_NAME||'').trim(),host=(e.DB_HOST||'').trim().toLowerCase();
 if(!productionWritesEnabled()&&(e.NODE_ENV==='production'||e.BULK179_WRITES_ENABLED!=='1'||e.BULK179_QA_DB_ACK!==name||!/(?:^|[_-])(qa|test|sandbox)(?:[_-]|$)/i.test(name)||!['localhost','127.0.0.1','::1'].includes(host)))return json({message:'Open Enquiries writes disabled outside isolated QA database'},403);
 if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return json({message:'Admin session required'},401);
 if(req.headers.get('origin')!==new URL(req.url).origin)return json({message:'Same-origin required'},403);
 return null;
}
function safeObject(v:unknown):v is Record<string,unknown>{return !!v && typeof v==='object' && !Array.isArray(v);}
function dataRow(r:RowDataPacket){const obj:Record<string,unknown>={};for(const [key,value] of Object.entries(r)){if(key!=='constructor')obj[key]=value;}return obj;}
const columns='open_enquriy_id AS id,uuid,title,description,user_id,ip_address,is_home,status,is_delete,is_email,name,email,phone,company,created_at,updated_at';
export async function bulk179OpenWrite(req:NextRequest,action:Action,rawId?:string):Promise<Response>{
 const denied=writeGate(req);if(denied)return denied;
 const pool=localAccountDatabase();if(!pool)return json({error:'Local database not configured'},503);
 let body:unknown;try{body=await req.json();}catch{return json({message:'Invalid JSON body'},400);}
 if(!safeObject(body))return json({message:'Invalid request body'},400);
 const connection=await pool.getConnection();
 try{
  await connection.beginTransaction();
  if(action==='home_status'||action==='delete_status'){
   const enquiryId=id(rawId),field=action==='home_status'?'is_home':'is_delete';
   if(enquiryId===null){await connection.rollback();return json({message:'Invalid enquiry id'},400);}
   const flag=body[field];
   if(flag!==0&&flag!==1){await connection.rollback();return json({message:action==='home_status'?'Invalid home status. Use 1 (Active) or 0 (Deactive).':'Invalid delete status. Use 1 (Active) or 0 (Deactive).'},400);}
   const [exists]=await connection.execute<RowDataPacket[]>('SELECT open_enquriy_id FROM open_enquriys WHERE open_enquriy_id=? FOR UPDATE',[enquiryId]);
   if(!exists.length){await connection.rollback();return json({message:'Open Enquiries not found'},404);}
   // Identifier is fixed from a two-element source-code allowlist, never a user-controlled SQL identifier.
   await connection.execute<ResultSetHeader>(`UPDATE open_enquriys SET ${field}=?,updated_at=NOW() WHERE open_enquriy_id=?`,[flag,enquiryId]);
   const [rows]=await connection.execute<RowDataPacket[]>(`SELECT ${columns} FROM open_enquriys WHERE open_enquriy_id=?`,[enquiryId]);
   await connection.commit();
   return json({message:action==='home_status'?'Home status updated':'Open Enquiries is removed',openEnquiries:dataRow(rows[0])});
  }
  const enquiryId=typeof body.enquiry_id==='number'?id(String(body.enquiry_id)):id(body.enquiry_id);
  const message=body.message;
  const user=safeObject(body.user)?body.user:null;
  const rawUser=user?.id;
  const userId=rawUser===''||rawUser===null||rawUser===undefined?null:id(String(rawUser));
  if(enquiryId===null||typeof message!=='string'||!message.trim()||message.length>100000||!user||(rawUser!==''&&rawUser!==null&&rawUser!==undefined&&userId===null)){
   await connection.rollback();return json({success:false,message:'Invalid enquiry_id, message or user'},400);
  }
  const [enquiries]=await connection.execute<RowDataPacket[]>('SELECT open_enquriy_id,user_id FROM open_enquriys WHERE open_enquriy_id=? FOR UPDATE',[enquiryId]);
  if(!enquiries.length){await connection.rollback();return json({success:false,message:'Open Enquiries not found'},404);}
  const replyId=userId??Number(enquiries[0].user_id);
  if(!Number.isSafeInteger(replyId)||replyId<=0){await connection.rollback();return json({success:false,message:'Missing reply user'},400);}
  const [result]=await connection.execute<ResultSetHeader>(`INSERT INTO open_enquriychats (uuid,user_id,enquiry_user_id,enquiry_id,message,reply_user_id,created_at,updated_at) VALUES (?,?,?,?,?,?,NOW(),NOW())`,[randomUUID(),userId,enquiries[0].user_id??null,enquiryId,message,replyId]);
  const [rows]=await connection.execute<RowDataPacket[]>(`SELECT open_enquriychats_id AS id,uuid,user_id,enquiry_user_id,enquiry_id,message,reply_user_id,created_at,updated_at FROM open_enquriychats WHERE open_enquriychats_id=?`,[result.insertId]);
  await connection.commit();return json({success:true,data:dataRow(rows[0])});
 }catch(error){try{await connection.rollback();}catch{}console.error('BULK179 Open Enquiries write failed',error);return json({success:false,error:'Server Error'},500);}finally{connection.release();}
}
