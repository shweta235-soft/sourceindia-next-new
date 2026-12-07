/** BULK172 — original sellerRoutes.js remaining four operations.
 * GET /sendmail-cron is NOT a read: legacy sends SMTP mail and updates records.
 * Its native route fails closed until an audited sender and retry/locking system exists.
 * QA-only queue and seller-message writes never send SMTP or external notifications.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {RowDataPacket,ResultSetHeader} from 'mysql2';
import {randomUUID,randomBytes} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminFaqSameOrigin} from '@/lib/localAdminFaqAuth';
import {sellerAdmin,sellerId,sellerJson,sellerError} from '@/lib/localBulk170Sellers';

function qaMailWritesAllowed():boolean{
 if(productionWritesEnabled())return true;

 const host=(process.env.DB_HOST??'').trim().toLowerCase();
 const name=(process.env.DB_NAME??'').trim();
 return process.env.NODE_ENV!=='production'
  && process.env.BULK172_SELLER_MAIL_WRITES_ENABLED==='true'
  && process.env.BULK172_QA_DATA_ACK==='I_ACCEPT_QA_WRITES'
  && ['localhost','127.0.0.1','::1'].includes(host)
  && /(^|[_-])(qa|test|sandbox)([_-]|$)/i.test(name);
}
async function jsonBody(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??''))return null;
 const header=req.headers.get('content-length');
 if(header!==null&&(!/^\d+$/.test(header)||Number(header)>20000))return null;
 try{
  const raw=await req.text();if(raw.length>20000)return null;
  const data:unknown=JSON.parse(raw);
  return data!==null&&typeof data==='object'&&!Array.isArray(data)?data as Record<string,unknown>:null;
 }catch{return null;}
}
const stripControl=(str:string)=>!/[\x00-\x08\x0b-\x1f]/.test(str);
const allowed=(params:URLSearchParams,keys:readonly string[])=>[...params.keys()].every(k=>keys.includes(k)&&params.getAll(k).length===1);

/** Express getEmailtemplate: Emails.findAll({is_seller_direct:1, title != "Sourcing Interest Alert" when notcomplete=0}, order id DESC). */
export async function bulk172GetEmailTemplate(req:NextRequest):Promise<Response>{
 if(sellerAdmin(req)===null)return sellerError(401,'Admin session required.');
 const params=new URL(req.url).searchParams;
 if(!allowed(params,['notcomplete']))return sellerError(400,'Invalid query parameters.');
 const value=params.get('notcomplete');
 if(value!==null&&!['0','1',''].includes(value))return sellerError(400,'Invalid notcomplete query parameter.');
 const db=localAccountDatabase();if(!db)return sellerError(503,'Local database not configured.');
 try{
  const exclude=value==='0'||value==='';
  const [rows]=await db.query<RowDataPacket[]>(`SELECT email_id AS id,uuid,title,email_for,description,subject,is_seller_direct,message,status,created_at,updated_at
   FROM emails WHERE is_seller_direct=1 ${exclude?`AND title <> 'Sourcing Interest Alert'`:''}
   ORDER BY email_id DESC LIMIT 2000`);
  return sellerJson(rows.map((row:RowDataPacket)=>({
   id:row.id,uuid:row.uuid,title:row.title,email_for:row.email_for,description:row.description,
   subject:row.subject,is_seller_direct:row.is_seller_direct,
   message:Buffer.isBuffer(row.message)?row.message.toJSON():row.message,
   status:row.status,created_at:row.created_at,updated_at:row.updated_at,
  })));
 }catch{return sellerError(503,'Seller email templates unavailable.');}
}

/** Legacy GET is mutating. Never invoke cron through GET when mail sending is not fully audited. */
export async function bulk172SendmailCron(req:NextRequest):Promise<Response>{
 if(sellerAdmin(req)===null)return sellerError(401,'Admin session required.');
 if(!adminFaqSameOrigin(req))return sellerError(403,'Same-origin request required.');
 return sellerJson({status:false,message:'Seller mail cron disabled: legacy GET sends email and mutates database. Verified SMTP delivery, deduplication, locking and QA authorization are required.'},501);
}

/** QA-only inserts/updates, no email; requires verified admin record and database transaction. */
export async function bulk172SellerMailWrite(req:NextRequest,action:'message'|'queue'):Promise<Response>{
 if(sellerAdmin(req)===null)return sellerError(401,'Admin session required.');
 if(!adminFaqSameOrigin(req))return sellerError(403,'Same-origin request required.');
 if(!qaMailWritesAllowed())return sellerError(403,'Seller mail writes disabled outside isolated QA.');
 const body=await jsonBody(req);if(!body)return sellerError(400,'Invalid JSON body.');
 let target:number|null=null,reason:string|null=null,ids:number[]=[],templateId:number|null=null;
 let list='',type='';
 if(action==='message'){
  if(Object.keys(body).some(k=>!['user_id','message'].includes(k)))return sellerError(400,'Unsupported message fields.');
  target=sellerId(body.user_id===undefined?null:String(body.user_id));
  if(target===null)return sellerError(400,'user_id is required.');
  if(typeof body.message!=='string'||body.message.length>10000||!stripControl(body.message))return sellerError(400,'Invalid message (maximum 10000 characters).');
  reason=body.message;
 }else{
  if(Object.keys(body).some(k=>!['ids','template_id','getNotCompleted','is_seller_direct','lastParam'].includes(k)))return sellerError(400,'Unsupported queue fields.');
  if(!Array.isArray(body.ids)||body.ids.length<1||body.ids.length>100)return sellerError(400,'Seller IDs missing (1–100 required).');
  const parsed=body.ids.map((n:unknown)=>sellerId(typeof n==='string'?n:typeof n==='number'?String(n):null));
  if(parsed.some(x=>x===null))return sellerError(400,'Invalid seller ID list.');
  ids=[...new Set(parsed as number[])];
  templateId=sellerId(body.template_id===undefined?null:String(body.template_id));
  if(templateId===null)return sellerError(400,'Template not selected.');
  if(typeof body.lastParam!=='string'||body.lastParam.length>255||!stripControl(body.lastParam))return sellerError(400,'Invalid lastParam.');
  if(!['0','1',0,1].includes(body.is_seller_direct as string|number))return sellerError(400,'Invalid is_seller_direct.');
  list=body.lastParam;type=String(body.is_seller_direct);
 }
 const db=localAccountDatabase();if(!db)return sellerError(503,'Local database not configured.');
 const conn=await db.getConnection().catch(()=>null);if(!conn)return sellerError(503,'QA database unavailable.');
 let active=false;
 try{
  await conn.beginTransaction();active=true;
  const [admins]=await conn.query<RowDataPacket[]>(`SELECT admin_id FROM admins WHERE admin_id=? AND status=1 LIMIT 1`,[sellerAdmin(req)]);
  if(!admins.length){await conn.rollback();active=false;return sellerError(403,'Admin account not active.');}
  if(action==='message'){
   // Lock the seller user row to serialize concurrent message upserts for same user.
   const [user]=await conn.query<RowDataPacket[]>(`SELECT user_id FROM users WHERE user_id=? AND is_seller=1 LIMIT 1 FOR UPDATE`,[target]);
   if(!user.length){await conn.rollback();active=false;return sellerError(404,'Seller not found.');}
   const [existing]=await conn.query<RowDataPacket[]>(`SELECT seller_message_id AS id FROM seller_messages WHERE user_id=? ORDER BY seller_message_id ASC LIMIT 1 FOR UPDATE`,[target]);
   if(existing.length){
    await conn.query<ResultSetHeader>(`UPDATE seller_messages SET message=?,updated_at=NOW() WHERE seller_message_id=? AND user_id=?`,[reason,existing[0].id,target]);
   }else{
    await conn.query<ResultSetHeader>(`INSERT INTO seller_messages (uuid,user_id,message,created_at,updated_at) VALUES (?,?,?,NOW(),NOW())`,[randomUUID(),target,reason]);
   }
   const [saved]=await conn.query<RowDataPacket[]>(`SELECT seller_message_id AS id,uuid,user_id,message,created_at,updated_at FROM seller_messages WHERE user_id=? ORDER BY seller_message_id ASC LIMIT 1`,[target]);
   await conn.commit();active=false;
   return sellerJson({message:existing.length?'Seller message updated':'Seller message created',data:saved[0],notificationDelivery:'not_sent_qa_only'});
  }
  const [tpl]=await conn.query<RowDataPacket[]>(`SELECT email_id FROM emails WHERE email_id=? AND is_seller_direct=1 LIMIT 1`,[templateId]);
  if(!tpl.length){await conn.rollback();active=false;return sellerJson({status:false,message:'Template not found'},404);}
  const [users]=await conn.query<RowDataPacket[]>(`SELECT user_id,company_id,email FROM users WHERE user_id IN (${ids.map(()=>'?').join(',')}) AND status=1 AND is_seller=1 AND is_delete=0 ORDER BY user_id ASC FOR UPDATE`,ids);
  if(users.some(r=>typeof r.email!=='string'||!r.email.trim()||r.company_id===null||r.company_id===undefined)){
   await conn.rollback();active=false;return sellerError(409,'Selected seller is missing email or company.');
  }
  if(users.length===0){await conn.rollback();active=false;return sellerJson({status:true,message:'0 emails queued successfully'});}
  const mailCode=`MAIL_${Date.now()}_${randomBytes(6).toString('hex')}`;
  await conn.query<ResultSetHeader>(`INSERT INTO mail_master (code,list,type,created_at,updated_at) VALUES (?,?,?,NOW(),NOW())`,[mailCode,list,type]);
  for(const user of users){
   await conn.query<ResultSetHeader>(`INSERT INTO seller_mail_histories
    (uuid,mail_type,mail_template_id,mail,mail_code,email_id,user_id,is_sent,is_failed,company_id,
     mail_send_time,open_token,ip_address,city,state,country,location,status,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NOW(),NOW())`,[
     randomUUID(),3,templateId,user.email,mailCode,templateId,Number(user.user_id),0,0,
     String(user.company_id),new Date().toISOString().slice(0,19).replace('T',' '),
     randomBytes(24).toString('hex'),'0.0.0.0','','','','',1
    ]);
  }
  await conn.commit();active=false;
  return sellerJson({status:true,message:`${users.length} emails queued successfully`,mailDelivery:'pending_qa_only'});
 }catch{
  if(active)try{await conn.rollback();}catch{}
  return sellerError(503,'Seller mail QA mutation unavailable.');
 }finally{conn.release();}
}
