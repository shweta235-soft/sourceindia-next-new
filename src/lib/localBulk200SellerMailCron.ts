/** BULK200: seller mail cron. Explicit isolated QA only, loopback SMTP capture sink.
 * Production GET remains 403; real external delivery is NEVER enabled by this module.
 * QA delivery and history status are NOT evidence of production mail parity.
 */
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {randomBytes} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {sellerAdmin} from '@/lib/localBulk170Sellers';
import {bulk200Json as reply,bulk200QaGate,bulk200VerifyDb} from '@/lib/localBulk200Safety';

// nodemailer is an existing project dependency. Use import() to avoid running it unless QA is authorized.
export async function bulk200SellerMailCron(req:NextRequest):Promise<Response>{
 if(req.nextUrl.searchParams.toString()!=='bulk200_send=1')return reply({status:false,message:'Side-effectful GET requires explicit isolated QA invocation.'},403);
 const denied=bulk200QaGate(req,'BULK200_MAIL_CRON_ENABLED');if(denied)return denied;
 const admin=sellerAdmin(req);if(admin===null)return reply({status:false,message:'Admin session required.'},401);
 const sink=(process.env.BULK200_SMTP_QA_SINK??'').trim();
 const port=Number(process.env.BULK200_SMTP_QA_PORT??1025);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sink)||!Number.isSafeInteger(port)||port<1||port>65535)
  return reply({status:false,message:'Dedicated QA SMTP sink configuration required.'},403);
 if(process.env.BULK200_QA_MAIL_ACK!=='LOCAL_SINK_ONLY')return reply({status:false,message:'QA mail capture acknowledgement missing.'},403);
 const pool=localAccountDatabase();if(!pool)return reply({status:false,message:'QA DB unavailable.'},503);
 const conn=await pool.getConnection().catch(()=>null);if(!conn)return reply({status:false,message:'QA DB unavailable.'},503);
 let lock=false,active=false;
 try{
  await bulk200VerifyDb(conn);
  const [admins]=await conn.execute<RowDataPacket[]>('SELECT admin_id FROM admins WHERE admin_id=? AND status=1 LIMIT 1',[admin]);
  if(!admins.length)return reply({status:false,message:'Admin account not active.'},403);
  const [locked]=await conn.execute<RowDataPacket[]>('SELECT GET_LOCK(?,0) AS locked',['si_b200_mail_cron_qa']);
  if(Number(locked[0]?.locked)!==1)return reply({status:false,message:'Another QA cron run is active.'},409);
  lock=true;
  // Local SMTP capture server (loopback, no TLS/auth, no real recipients).
  // @ts-ignore — nodemailer is bundled, some SourceIndia checkouts do not have @types/nodemailer.
  const nodemailer=await import('nodemailer');
  const transport=nodemailer.default.createTransport({host:'127.0.0.1',port,secure:false,ignoreTLS:true,
   connectionTimeout:2000,greetingTimeout:2000,socketTimeout:4000,pool:false});
  await conn.beginTransaction();active=true;
  const [jobs]=await conn.execute<RowDataPacket[]>(`SELECT seller_mail_history_id AS id,email_id,user_id,open_token
     FROM seller_mail_histories WHERE status=1 AND is_sent=0 AND is_failed=0
     ORDER BY seller_mail_history_id ASC LIMIT 25 FOR UPDATE`);
  if(!jobs.length){await conn.commit();active=false;return reply({status:true,message:'No pending emails',qa_sink_only:true});}
  let sent=0,failed=0;
  for(const job of jobs){
   const [template]=await conn.execute<RowDataPacket[]>(`SELECT subject,message FROM emails WHERE email_id=? AND is_seller_direct=1 LIMIT 1`,[job.email_id]);
   if(!template.length){
    await conn.execute<ResultSetHeader>(`UPDATE seller_mail_histories SET is_sent=0,is_failed=1,reason=?,updated_at=NOW() WHERE seller_mail_history_id=?`,
     ['QA: template not found',job.id]);failed++;continue;
   }
   // Never copy real passwords or real recipient addresses into a QA message body.
   const subject=`[SOURCEINDIA QA ${String(job.id)}] ${String(template[0].subject??'Seller message').slice(0,160)}`;
   const cleanHtml=Buffer.isBuffer(template[0].message)?template[0].message.toString('utf8'):String(template[0].message??'');
   const html=cleanHtml.replace(/{{\s*USER_(?:PASSWORD|EMAIL|NAME)\s*}}/gi,'[QA REDACTED]')
     .replace(/{{\s*APP_URL\s*}}/gi,'http://127.0.0.1/')
     .replace(/{{\s*VERIFICATION_LINK\s*}}/gi,'[QA LINK OMITTED]')
     .replace(/<img\b[^>]*>/gi,'');
   try{
    const message={from:{name:'SourceIndia QA',address:'qa@localhost.invalid'},to:sink,subject,html,
     headers:{'X-SourceIndia-QA-Only':'true','X-SourceIndia-Queue-ID':String(job.id)}};
    const result=await transport.sendMail(message);
    if(typeof result!=='object'||result===null||!('accepted' in result)||!Array.isArray(result.accepted)||result.accepted.length===0)throw Error('QA_CAPTURE_NOT_ACCEPTED');
    const token=job.open_token||randomBytes(24).toString('hex');
    await conn.execute<ResultSetHeader>(`UPDATE seller_mail_histories SET is_sent=1,is_failed=0,reason=NULL,open_token=?,updated_at=NOW()
      WHERE seller_mail_history_id=?`,[token,job.id]);sent++;
   }catch{
    // Keep for retry rather than falsely reporting a failed recipient delivery.
    await conn.rollback();active=false;
    return reply({status:false,message:'QA SMTP capture unavailable. No DB changes committed; avoid retrying until sink inspected.',qa_sink_only:true},503);
   }
  }
  await conn.commit();active=false;
  return reply({status:failed===0,message:failed?'Batch processed with failures':'Batch processed successfully!',
   summary:{total:jobs.length,sent,failed},qa_sink_only:true});
 }catch{return reply({status:false,message:'QA mail cron failed without parity claim.'},503);}
 finally{
  if(active)try{await conn.rollback();}catch{}
  if(lock)try{await conn.execute('SELECT RELEASE_LOCK(?)',['si_b200_mail_cron_qa']);}catch{}
  conn.release();
 }
}
