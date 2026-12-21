/** BULK180: Express enquiry status, chat create and bulk soft-delete.
 * Explicit admin authorization, same-origin and isolated QA DB gates.
 * Every mutation is parameterized and transactional, never run on production DB.
 */
import 'server-only';
import {productionWritesEnabled} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {RowDataPacket,ResultSetHeader,PoolConnection} from 'mysql2/promise';
import {randomUUID} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';

type Action='prove-enquiry'|'send-message'|'delete-selected';
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const id=(value:unknown):number|null=>(typeof value==='number'||typeof value==='string')&&/^[1-9][0-9]{0,14}$/.test(String(value))&&Number.isSafeInteger(Number(value))?Number(value):null;
function writeScope():Response|null{
 const p=process.env,name=(p.DB_NAME??'').trim(),host=(p.DB_HOST??'').trim().toLowerCase();
 if(!productionWritesEnabled()&&(p.NODE_ENV==='production'||p.BULK180_WRITES_ENABLED!=='1'||p.BULK180_QA_DB_ACK!==name||!/(?:^|[_-])(qa|test|sandbox)(?:[_-]|$)/i.test(name)||!['localhost','127.0.0.1','::1'].includes(host)))return json({message:'Enquiries writes disabled outside isolated QA database'},403);
 return null;
}
function gate(req:NextRequest):Response|null{
 const denied=writeScope();if(denied)return denied;
 if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return json({message:'Valid admin session required'},401);
 const origin=req.headers.get('origin');if(origin!==new URL(req.url).origin)return json({message:'Same-origin request required'},403);
 return null;
}
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
async function abort(c:PoolConnection,result:unknown,status:number){await c.rollback();return json(result,status);}

// Called only after the account route verifies the bearer profile. Bind the
// sender to that profile again under lock, never to fields from the POST body.
export async function replyToOwnedEnquiry(request:Request, enquiryId:number, userId:number, companyId:number, message:string) {
 const denied=writeScope();
 if(denied)return denied;
 if(request.headers.get('origin')!==new URL(request.url).origin || request.headers.get('sec-fetch-site')==='cross-site')
  return json({message:'Same-origin request required'},403);
 const pool=localAccountDatabase();
 if(!pool)return json({message:'Message storage unavailable.'},503);
 const c=await pool.getConnection();
 try {
  await c.beginTransaction();
  const [owners]=await c.execute<RowDataPacket[]>(`
   SELECT e.is_approve FROM enquiries e JOIN users u ON u.user_id=e.user_id
   WHERE e.enquiry_id=? AND u.user_id=? AND u.company_id=? AND e.buyer_company_id=u.company_id
    AND u.status=1 AND u.is_delete=0 AND e.is_delete=0 FOR UPDATE`,[enquiryId,userId,companyId]);
  if(!owners.length)return abort(c,{message:'Enquiry not found.'},404);
  if(Number(owners[0].is_approve)!==1)return abort(c,{message:'Enquiry approval required.'},403);
  const [threads]=await c.execute<RowDataPacket[]>(`
   SELECT enquiry_message_id,seller_company_id FROM enquiry_messages
   WHERE enquiry_id=? AND buyer_company_id=? AND is_delete=0 LIMIT 2 FOR UPDATE`,[enquiryId,companyId]);
  if(threads.length!==1)return abort(c,{message:'A single active message thread is required.'},409);
  const thread=threads[0];
  const [recipient]=await c.execute<RowDataPacket[]>(`
   SELECT company_id FROM enquiry_users WHERE enquiry_id=? AND company_id=? AND is_delete=0 LIMIT 1 FOR UPDATE`,
   [enquiryId,thread.seller_company_id]);
  if(!recipient.length)return abort(c,{message:'Enquiry recipient unavailable.'},409);
  const [base]=await c.execute<RowDataPacket[]>('SELECT user_message_id FROM user_messages WHERE message_id=? AND is_delete=0 LIMIT 1 FOR UPDATE',[thread.enquiry_message_id]);
  if(!base.length)return abort(c,{message:'This enquiry does not have a message thread to reply to yet.'},409);
  await c.execute(`INSERT INTO user_messages
   (uuid,message_id,user_id,company_id,user_company_id,seller_id,message,read_message,is_delete,created_at,updated_at)
   VALUES (?,?,?,?,0,0,?,0,0,NOW(),NOW())`,[randomUUID(),thread.enquiry_message_id,userId,companyId,message]);
  await c.commit();
  return json({sent:true});
 } catch {
  await c.rollback();
  return json({message:'Sending could not be confirmed. Refresh messages before trying again.'},502);
 } finally {
  c.release();
 }
}
async function prove(c:PoolConnection,body:Record<string,unknown>):Promise<Response>{
 const type=id(body.type),enqId=id(body.enq_id),childId=id(body.id);
 if(type===null||(enqId===null&&childId===null))return abort(c,{success:0,message:'Missing required fields'},400);
 if(type===1||type===2){
  if(childId===null)return abort(c,{success:0,message:'Enquiry user not found'},404);
  const [existing]=await c.execute<RowDataPacket[]>('SELECT enquiry_user_id FROM enquiry_users WHERE enquiry_user_id=? FOR UPDATE',[childId]);
  if(!existing.length)return abort(c,{success:0,message:'Enquiry user not found'},404);
  await c.execute<ResultSetHeader>('UPDATE enquiry_users SET enquiry_status=?,updated_at=NOW() WHERE enquiry_user_id=?',[type,childId]);
  await c.commit();return json({success:1,message:'Enquiry user status updated successfully'});
 }
 if(enqId!==null){
  const [existing]=await c.execute<RowDataPacket[]>('SELECT enquiry_id FROM enquiries WHERE enquiry_id=? FOR UPDATE',[enqId]);
  if(!existing.length)return abort(c,{success:0,message:'Enquiry not found'},404);
  await c.execute<ResultSetHeader>('UPDATE enquiries SET status=?,updated_at=NOW() WHERE enquiry_id=?',[type,enqId]);
  await c.commit();return json({success:1,message:'Enquiry closed successfully'});
 }
 return abort(c,{success:0,message:'Invalid request'},400);
}
async function sendMessage(c:PoolConnection,body:Record<string,unknown>):Promise<Response>{
 const enquiryId=id(body.enquiry_id),message=body.message,user=body.user;
 if(enquiryId===null||typeof message!=='string'||!message.trim()||message.length>65535||!object(user))return abort(c,{success:false,message:'Invalid enquiry_id, message or user'},400);
 const userId=id(user.id),companyId=id(user.company_id);
 if(userId===null||companyId===null)return abort(c,{success:false,message:'Invalid user.id or user.company_id'},400);
 const [pair]=await c.execute<RowDataPacket[]>('SELECT enquiry_message_id FROM enquiry_messages WHERE enquiry_id=? ORDER BY enquiry_message_id LIMIT 1',[enquiryId]);
 const [base]=await c.execute<RowDataPacket[]>('SELECT um.user_message_id FROM user_messages um INNER JOIN enquiry_messages em ON um.message_id=em.enquiry_message_id WHERE um.is_delete=0 AND em.enquiry_id=? LIMIT 1',[enquiryId]);
 if(!pair.length||!base.length)return abort(c,{success:false,message:'No base message found'},400);
 // The original controller sets user_company_id and seller_id to 0.
 // UserMessage has no enquiry_id model field: Sequelize ignores that request property.
 const [result]=await c.execute<ResultSetHeader>(`INSERT INTO user_messages (uuid,message_id,user_id,company_id,user_company_id,seller_id,message,read_message,is_delete,created_at,updated_at) VALUES (?,?,?,?,0,0,?,0,0,NOW(),NOW())`,[randomUUID(),pair[0].enquiry_message_id,userId,companyId,message]);
 const [rows]=await c.execute<RowDataPacket[]>('SELECT user_message_id AS id,uuid,message_id,user_id,company_id,user_company_id,seller_id,message,read_message,created_at,updated_at,is_delete FROM user_messages WHERE user_message_id=?',[result.insertId]);
 const data=rows[0];await c.commit();return json({success:true,data});
}
async function deleteSelected(c:PoolConnection,body:Record<string,unknown>):Promise<Response>{
 const values=body.ids;
 if(!Array.isArray(values)||values.length===0)return abort(c,{message:'Please provide an array of IDs to update.'},400);
 if(values.length>500||values.some(x=>id(x)===null))return abort(c,{message:'Invalid enquiry IDs (maximum 500).'},400);
 const ids=[...new Set(values.map(x=>id(x)!))],placeholders=ids.map(()=>'?').join(',');
 const [rows]=await c.execute<RowDataPacket[]>(`SELECT enquiry_id FROM enquiries WHERE enquiry_id IN (${placeholders}) AND is_delete=0 FOR UPDATE`,ids);
 if(!rows.length)return abort(c,{message:'No enquiries found with the given IDs.'},404);
 await c.execute<ResultSetHeader>(`UPDATE enquiries SET is_delete=1,updated_at=NOW() WHERE enquiry_id IN (${placeholders})`,ids);
 await c.commit();return json({message:`${rows.length} enquiries marked as deleted.`});
}
export async function bulk180Write(req:NextRequest,action:Action):Promise<Response>{
 const denied=gate(req);if(denied)return denied;
 const pool=localAccountDatabase();if(!pool)return json({error:'Local database not configured'},503);
 if(Number(req.headers.get('content-length')??0)>1_000_000)return json({message:'Request body too large'},413);
 let data:unknown;try{data=await req.json();}catch{return json({message:'Invalid JSON body'},400);}
 if(!object(data))return json({message:'Invalid JSON object'},400);
 const connection=await pool.getConnection();
 try{
  await connection.beginTransaction();
  switch(action){case 'prove-enquiry':return await prove(connection,data);case 'send-message':return await sendMessage(connection,data);case 'delete-selected':return await deleteSelected(connection,data);}
 }catch(err){try{await connection.rollback();}catch{}console.error('BULK180 Enquiries write failed',err);return json({success:false,message:'Server error'},500);}finally{connection.release();}
}

/** Seller-only reply path. Caller must first verify the seller bearer profile. */
export async function createSellerLeadReply(input:{number:string;message:string;userId:number;companyId:number}):Promise<Response>{
 const p=process.env,name=(p.DB_NAME??'').trim(),host=(p.DB_HOST??'').trim().toLowerCase();
 if(p.NODE_ENV==='production'||p.BULK180_WRITES_ENABLED!=='1'||p.BULK180_QA_DB_ACK!==name||!/(?:^|[_-])(qa|test|sandbox)(?:[_-]|$)/i.test(name)||!['localhost','127.0.0.1','::1'].includes(host))
  return json({message:'Seller replies are enabled only for the acknowledged local QA database.'},403);
 const pool=localAccountDatabase();if(!pool)return json({message:'Message storage is unavailable.'},503);
 const c=await pool.getConnection();
 try{
  await c.beginTransaction();
  const [leads]=await c.execute<RowDataPacket[]>(`
   SELECT e.enquiry_id,e.buyer_company_id
   FROM enquiries e
   INNER JOIN enquiry_users eu ON eu.enquiry_id=e.enquiry_id
   INNER JOIN users seller ON seller.user_id=? AND seller.company_id=?
    AND seller.is_seller=1 AND seller.status=1 AND seller.is_approve=1 AND seller.is_delete=0
   WHERE e.enquiry_number=? AND e.company_id=? AND eu.company_id=?
    AND e.is_approve=1 AND e.is_delete=0 AND eu.is_delete=0
   LIMIT 2 FOR UPDATE`,[input.userId,input.companyId,input.number,input.userId,input.companyId]);
  if(leads.length!==1)return abort(c,{message:'Approved lead not found for this seller.'},404);
  const enquiryId=Number(leads[0].enquiry_id),buyerCompanyId=Number(leads[0].buyer_company_id);
  if(!Number.isSafeInteger(enquiryId)||enquiryId<1||!Number.isSafeInteger(buyerCompanyId)||buyerCompanyId<1)
   return abort(c,{message:'Lead participants could not be verified.'},409);
  const [threads]=await c.execute<RowDataPacket[]>(`
   SELECT enquiry_message_id FROM enquiry_messages
   WHERE enquiry_id=? AND seller_company_id=? AND buyer_company_id=? AND is_delete=0
   LIMIT 2 FOR UPDATE`,[enquiryId,input.companyId,buyerCompanyId]);
  if(threads.length!==1)return abort(c,{message:'A single active lead conversation is required.'},409);
  const messageId=Number(threads[0].enquiry_message_id);
  const [baseMessages]=await c.execute<RowDataPacket[]>(
   'SELECT user_message_id FROM user_messages WHERE message_id=? AND is_delete=0 LIMIT 1 FOR UPDATE',[messageId]);
  if(!baseMessages.length)return abort(c,{message:'The lead conversation has no original message.'},409);
  await c.execute(`INSERT INTO user_messages
   (uuid,message_id,user_id,company_id,user_company_id,seller_id,message,read_message,is_delete,created_at,updated_at)
   VALUES (?,?,?,?,0,0,?,0,0,NOW(),NOW())`,[randomUUID(),messageId,input.userId,input.companyId,input.message]);
  await c.commit();return json({sent:true,message:'Reply sent.'});
 }catch(err){try{await c.rollback();}catch{}console.error('Seller lead reply failed',err instanceof Error?err.message:'Unknown error');return json({message:'Could not save the reply. Please refresh and try again.'},500);}
 finally{c.release();}
}
