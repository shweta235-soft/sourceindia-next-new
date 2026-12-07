/** BULK149 — Native Seller Mail Histories, original Express 10 method/path contracts.
 * Source: legacy/sourceindia-express/controllers/sellerMailHistoriesController.js
 * Real recipients, production writes and tracking side effects stay disabled.
 * QA-only outbound email is restricted to a loopback SMTP capture server.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {RowDataPacket,ResultSetHeader,PoolConnection} from 'mysql2/promise';
import {timingSafeEqual,randomBytes} from 'node:crypto';
import nodemailer from 'nodemailer';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const unavailable=()=>response({error:'Local database unavailable'},503);
const database=()=>localAccountDatabase();
const idOf=(s:string)=>/^[1-9]\d{0,14}$/.test(s)&&Number.isSafeInteger(+s)?+s:null;
const textLike=(s:string)=>s.replace(/[\\%_]/g,c=>'\\'+c);
const n=(x:unknown)=>Number(x||0);
const iso=(v:unknown)=>v instanceof Date?v.toISOString():v;
const saneString=(s:string,max=255)=>s.length<=max&&!s.includes('\0');
const dateColumn=(field:string)=>`CASE WHEN ${field} IS NULL OR YEAR(${field})=0 THEN NULL ELSE CONCAT(LEFT(DATE_FORMAT(${field},'%Y-%m-%dT%H:%i:%s.%f'),23),'Z') END`;
interface Dict extends RowDataPacket { [key:string]:any }
const ROOT='FROM seller_mail_histories smh';
const mailJoin=`FROM mail_master mm INNER JOIN seller_mail_histories smh ON smh.mail_code=mm.code`;
const orderDir=(value:string|null,defaultValue:'ASC'|'DESC'='DESC')=>value==='ASC'?'ASC':value==='DESC'?'DESC':defaultValue;
const senderFields='smh.seller_mail_history_id AS id,smh.user_id,u.fname,u.lname,u.email AS user_email,ci.organization_name,e.title AS mail_title,smh.mail_type,smh.country,smh.state,smh.city,smh.status,smh.created_at,smh.updated_at';
const senderJoin=`${ROOT} LEFT JOIN users u ON u.user_id=smh.user_id LEFT JOIN company_info ci ON ci.company_id=u.company_id LEFT JOIN emails e ON e.email_id=smh.email_id`;

/** Faithful summary of the original seller mail history list, including null names. */
export async function listSellerMailHistories(req:NextRequest){
 const db=database();if(!db)return unavailable();const userId=req.nextUrl.searchParams.get('user_id');
 if(userId!==null&&!saneString(userId))return response({message:'Invalid user ID'},400);
 try{
  const where=userId?' WHERE smh.user_id=?':'';
  const [rows]=await db.execute<Dict[]>(`SELECT ${senderFields} ${senderJoin}${where} ORDER BY smh.seller_mail_history_id ASC`,userId?[userId]:[]);
  return response(rows.map(r=>({id:r.id,user_id:r.user_id,fname:r.fname??null,lname:r.lname??null,user_name:r.user_email===null?null:`${r.fname} ${r.lname}`,user_email:r.user_email??null,user_company_name:r.organization_name||null,mail_title:r.mail_title||null,mail_type:r.mail_type===0?'Direct':r.mail_type===1?'Selected':r.mail_type===3?'All':'Unknown',country:r.country,state:r.state,city:r.city,status:r.status,created_at:iso(r.created_at),updated_at:iso(r.updated_at)})));
 }catch{return unavailable();}
}

function windowFor(q:URLSearchParams):[string,string]|null{
 const range=(q.get('dateRange')||'').toLowerCase().replace(/\s/g,'');if(!range)return null;
 const now=new Date(),mid=new Date(now);mid.setHours(0,0,0,0);
 const fmt=(v:Date)=>`${v.getFullYear()}-${String(v.getMonth()+1).padStart(2,'0')}-${String(v.getDate()).padStart(2,'0')} ${String(v.getHours()).padStart(2,'0')}:${String(v.getMinutes()).padStart(2,'0')}:${String(v.getSeconds()).padStart(2,'0')}`;
 let start:Date|null=null,end=now;
 if(range==='today')start=mid;
 else if(range==='yesterday'){start=new Date(mid);start.setDate(start.getDate()-1);end=new Date(mid.getTime()-1);}
 else if(range==='thismonth')start=new Date(now.getFullYear(),now.getMonth(),1);
 else if(range==='lastmonth'){start=new Date(now.getFullYear(),now.getMonth()-1,1);end=new Date(new Date(now.getFullYear(),now.getMonth(),1).getTime()-1);}
 else if(range==='customrange'){
  const a=q.get('startDate')??'',b=q.get('endDate')??'';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(a)||!/^\d{4}-\d{2}-\d{2}$/.test(b))return null;
  start=new Date(a+'T00:00:00');end=new Date(b+'T23:59:59.999');
 }else{
  const days=range==='last7days'?7:range==='last30days'?30:/^\d{1,3}$/.test(range)?Number(range):null;
  if(!days||days>366)return null;
  start=new Date(mid);start.setDate(start.getDate()-days+1);
 }
 if(!start||Number.isNaN(+start)||Number.isNaN(+end))return null;
 return [fmt(start),fmt(end)];
}
const masterCounts=`SUM(CASE WHEN smh.is_sent=0 AND smh.is_failed=0 AND smh.status=1 THEN 1 ELSE 0 END) AS pending_count,
 SUM(CASE WHEN smh.is_sent=1 THEN 1 ELSE 0 END) AS success_count,
 SUM(CASE WHEN smh.is_failed=1 THEN 1 ELSE 0 END) AS failed_count,
 SUM(CASE WHEN smh.is_open=1 THEN 1 ELSE 0 END) AS opened_count,
 SUM(CASE WHEN smh.is_open=0 THEN 1 ELSE 0 END) AS not_opened_count,
 COUNT(smh.seller_mail_history_id) AS total_mail_histories`;

export async function sellerMailGrid(req:NextRequest){
 const db=database();if(!db)return unavailable();const q=req.nextUrl.searchParams;
 const page=Number(q.get('page')??1),limit=Number(q.get('limit')??10),search=q.get('search')??'';
 if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(limit)||limit<1||limit>200||!Number.isSafeInteger((page-1)*limit)||!saneString(search,255))return response({message:'Invalid pagination or search'},400);
 const orders:Record<string,string>={id:'mm.mail_master_id',mail_code:'mm.code',mail_master_list:'mm.list',mail_master_type:'mm.type',pending_count:'pending_count',success_count:'success_count',failed_count:'failed_count',opened_count:'opened_count',not_opened_count:'not_opened_count',total_mail_histories:'total_mail_histories',created_at:'mm.created_at',updated_at:'mm.updated_at'};
 const sortBy=orders[q.get('sortBy')||'id']||orders.id,direction=orderDir(q.get('sort'),'DESC');
 const deleted=q.get('getDeleted')==='true'?1:0,company=q.get('companyId')||null,mailType=q.get('mail_type')||null;
 if(company&&!saneString(company)||mailType&&!saneString(mailType))return response({message:'Invalid filter'},400);
 const terms=['smh.is_delete=?','(? IS NULL OR smh.company_id=?)','(? IS NULL OR smh.mail_type=?)','(mm.code LIKE ? OR mm.list LIKE ? OR mm.type LIKE ?)'];
 const args:(string|number|null)[]=[deleted,company,company,mailType,mailType,...Array(3).fill('%'+search+'%')];
 const span=windowFor(q);if(span){terms.push('smh.created_at BETWEEN ? AND ?');args.push(...span);}
 const where='WHERE '+terms.join(' AND ');
 try{
  const [[total],[filtered],[rows]]=await Promise.all([
   db.execute<Dict[]>(`SELECT COUNT(DISTINCT mm.mail_master_id) AS total ${mailJoin} WHERE smh.is_delete=?`,[deleted]),
   db.execute<Dict[]>(`SELECT COUNT(DISTINCT mm.mail_master_id) AS total ${mailJoin} ${where}`,args),
   db.query<Dict[]>(`SELECT mm.mail_master_id AS id,mm.code AS mail_code,mm.list AS mail_master_list,mm.type AS mail_master_type,${dateColumn('mm.created_at')} AS created_at,${dateColumn('mm.updated_at')} AS updated_at,${masterCounts} ${mailJoin} ${where} GROUP BY mm.mail_master_id,mm.code,mm.list,mm.type,mm.created_at,mm.updated_at ORDER BY ${sortBy} ${direction} LIMIT ? OFFSET ?`,[...args,limit,(page-1)*limit])
  ]);
  return response({data:rows.map(r=>({id:r.id,mail_code:r.mail_code,mail_master_list:r.mail_master_list,mail_master_type:r.mail_master_type,pending_count:n(r.pending_count),success_count:n(r.success_count),failed_count:n(r.failed_count),opened_count:n(r.opened_count),not_opened_count:n(r.not_opened_count),total_mail_histories:n(r.total_mail_histories),created_at:iso(r.created_at),updated_at:iso(r.updated_at)})),totalRecords:n(total[0]?.total),filteredRecords:n(filtered[0]?.total)});
 }catch{return unavailable();}
}

const detailFilters:Record<string,string>={id:'smh.seller_mail_history_id',user_name:'user_name',user_email:'u.email',organization_name:'organization_name',delivery_status:'delivery_status',is_open:'smh.is_open',open_count:'smh.open_count',opened_at:'smh.opened_at',mail_send_time:'smh.mail_send_time',mail_type:'smh.mail_type',city:'smh.city',state:'smh.state',country:'smh.country',created_at:'smh.created_at',updated_at:'smh.updated_at'};
export async function sellerMailDetails(req:NextRequest,mailCode:string){
 const db=database();if(!db)return unavailable();if(!mailCode.trim()||!saneString(mailCode))return response({message:'Invalid mail history code.'},400);
 const q=req.nextUrl.searchParams,page=Number(q.get('page')??1),limit=Number(q.get('limit')??25),search=q.get('search')??'';
 if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(limit)||limit<1||limit>200||!Number.isSafeInteger((page-1)*limit)||!saneString(search))return response({message:'Invalid pagination or search'},400);
 const sort=orderDir(q.get('sort')),order=detailFilters[q.get('sortBy')||'id']||detailFilters.id;
 const filter=(q.get('statusFilter')||q.get('status')||'all').toLowerCase();if(!['all','pending','success','failed'].includes(filter))return response({message:'Invalid status filter'},400);
 const deleted=q.get('getDeleted')==='true'?1:0,pat='%'+search+'%';
 const where=`smh.mail_code=? AND smh.is_delete=? AND (?='all' OR (?='pending' AND smh.is_sent=0 AND smh.is_failed=0 AND smh.status=1) OR (?='success' AND smh.is_sent=1) OR (?='failed' AND smh.is_failed=1)) AND (
  CONCAT(COALESCE(u.fname,''),' ',COALESCE(u.lname,'')) LIKE ? OR COALESCE(u.email,'') LIKE ? OR COALESCE(ci.organization_name,'') LIKE ? OR COALESCE(smh.mail,'') LIKE ? OR COALESCE(smh.city,'') LIKE ? OR COALESCE(smh.state,'') LIKE ? OR COALESCE(smh.country,'') LIKE ? OR COALESCE(smh.ip_address,'') LIKE ?) `;
 const args:(string|number)[]=[mailCode,deleted,filter,filter,filter,filter,...Array(8).fill(pat)];
 const detailJoins=`${ROOT} LEFT JOIN users u ON u.user_id=smh.user_id LEFT JOIN company_info ci ON ci.company_id=u.company_id`;
 try{
  const [summaryRows]=await db.execute<Dict[]>(`SELECT COALESCE(mm.mail_master_id,0) AS id,smh.mail_code,MAX(mm.list) AS mail_master_list,MAX(mm.type) AS mail_master_type,MIN(smh.created_at) AS created_at,MAX(smh.updated_at) AS updated_at,${masterCounts} ${ROOT} LEFT JOIN mail_master mm ON mm.code=smh.mail_code WHERE smh.mail_code=? AND smh.is_delete=? GROUP BY smh.mail_code`,[mailCode,deleted]);
  const summary=summaryRows[0];if(!summary)return response({message:'Mail history details not found.'},404);
  const [[filtered],[rows]]=await Promise.all([
   db.execute<Dict[]>(`SELECT COUNT(*) AS total ${detailJoins} WHERE ${where}`,args),
   db.query<Dict[]>(`SELECT smh.seller_mail_history_id AS id,smh.user_id,TRIM(CONCAT(COALESCE(u.fname,''),' ',COALESCE(u.lname,''))) AS user_name,u.email AS user_email,COALESCE(ci.organization_name,'') AS organization_name,smh.mail,smh.mail_type,smh.mail_template_id,smh.email_id,smh.is_sent,smh.is_failed,smh.company_id,smh.mail_send_time,smh.open_token,smh.is_open,smh.open_count,smh.opened_at,smh.last_open_ip,smh.last_user_agent,smh.ip_address,smh.city,smh.state,smh.country,smh.location,smh.status,smh.created_at,smh.updated_at,CASE WHEN smh.is_sent=1 THEN 'Success' WHEN smh.is_failed=1 THEN 'Failed' ELSE 'Pending' END AS delivery_status ${detailJoins} WHERE ${where} ORDER BY ${order} ${sort} LIMIT ? OFFSET ?`,[...args,limit,(page-1)*limit])
  ]);
  return response({summary:{id:summary.id,mail_code:summary.mail_code,mail_master_list:summary.mail_master_list||summary.mail_code,mail_master_type:summary.mail_master_type||null,pending_count:n(summary.pending_count),success_count:n(summary.success_count),failed_count:n(summary.failed_count),opened_count:n(summary.opened_count),not_opened_count:n(summary.not_opened_count),total_mail_histories:n(summary.total_mail_histories),created_at:iso(summary.created_at),updated_at:iso(summary.updated_at)},data:rows.map(r=>({...r,opened_at:iso(r.opened_at),created_at:iso(r.created_at),updated_at:iso(r.updated_at),mail_type_label:Number(r.mail_type)===0?'Direct':Number(r.mail_type)===1?'Selected':Number(r.mail_type)===3?'All':'-'})),totalRecords:n(summary.total_mail_histories),filteredRecords:n(filtered[0]?.total)});
 }catch{return unavailable();}
}

/** Real production database is not write-authorized; a separate QA database and token are mandatory. */
function qaDatabase(env:NodeJS.ProcessEnv=process.env){const name=env.DB_NAME??'',host=(env.DB_HOST??'').toLowerCase();return env.NODE_ENV!=='production'&&env.SOURCEINDIA_SELLER_MAIL_QA_WRITES_ENABLED==='1'&&name.length>0&&name===env.SOURCEINDIA_SELLER_MAIL_QA_DB_NAME&&/(qa|test|sandbox)/i.test(name)&&['localhost','127.0.0.1','::1'].includes(host);}
export function sellerMailQaGate(req:NextRequest,env:NodeJS.ProcessEnv=process.env):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 if(!qaDatabase(env))return response({message:'Seller mail history writes disabled.'},403);
 const secret=env.SOURCEINDIA_SELLER_MAIL_QA_TOKEN??'',header=req.headers.get('authorization')??'',token=header.startsWith('Bearer ')?header.slice(7):'';
 if(secret.length<32||Buffer.byteLength(secret)!==Buffer.byteLength(token)||!timingSafeEqual(Buffer.from(secret),Buffer.from(token)))return response({message:'QA authorization required.'},401);
 const origin=req.headers.get('origin');if(origin){try{if(new URL(origin).origin!==new URL(req.url).origin)return response({message:'Origin denied.'},403);}catch{return response({message:'Origin denied.'},403);}}
 return null;
}
async function readBody(req:NextRequest){
 const length=Number(req.headers.get('content-length')??0);if(!Number.isFinite(length)||length>32768)return null;
 const type=req.headers.get('content-type')??'';
 try{
  if(type.startsWith('application/json')){const x:unknown=await req.json();return x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:null;}
  if(type.startsWith('application/x-www-form-urlencoded')){const x=await req.text();if(x.length>32768)return null;const out:Record<string,unknown>={};for(const [k,v] of new URLSearchParams(x)){if(Object.hasOwn(out,k))return null;out[k]=v;}return out;}
 }catch{return null;}return null;
}
async function txn<T>(fn:(c:PoolConnection)=>Promise<T>){const db=database();if(!db)throw Error('NO_DB');const c=await db.getConnection();try{await c.beginTransaction();const out=await fn(c);await c.commit();return out;}catch(err){await c.rollback();throw err;}finally{c.release();}}
const mailFields='seller_mail_history_id AS id,uuid,mail_type,mail_template_id,mail,mail_code,email_id,user_id,is_sent,is_failed,company_id,mail_send_time,open_token,is_open,open_count,opened_at,last_open_ip,last_user_agent,ip_address,city,state,country,location,reason,status,is_delete,created_at,updated_at';
async function byId(c:PoolConnection,id:number){const [rows]=await c.execute<Dict[]>(`SELECT ${mailFields} FROM seller_mail_histories WHERE seller_mail_history_id=? LIMIT 1 FOR UPDATE`,[id]);return rows[0]??null;}
const serialize=(r:Dict)=>({...r,opened_at:iso(r.opened_at),created_at:iso(r.created_at),updated_at:iso(r.updated_at)});
export async function updateSellerMailFlag(req:NextRequest,raw:string,key:'status'|'is_delete'){
 const blocked=sellerMailQaGate(req);if(blocked)return blocked;const id=idOf(raw);if(id===null)return response({message:'Seller mail histories not found'},404);
 const body=await readBody(req);const value=body?.[key];if(value!==0&&value!==1)return response({message:key==='status'?'Invalid home status. Use 1 (Active) or 0 (Deactive).':'Invalid delete status. Use 1 (Active) or 0 (Deactive).'},400);
 try{return await txn(async c=>{const previous=await byId(c,id);if(!previous)return response({message:'Seller mail histories not found'},404);await c.execute(`UPDATE seller_mail_histories SET ${key}=?,updated_at=NOW() WHERE seller_mail_history_id=?`,[value,id]);const updated=await byId(c,id);return response(key==='status'?{message:'Home status updated',sellerMailHistories:serialize(updated!)}:{message:'Seller mail histories is removed',enquiries:serialize(updated!)});});}catch{return unavailable();}
}
export async function deleteSellerMailHistory(req:NextRequest,raw:string){const blocked=sellerMailQaGate(req);if(blocked)return blocked;const id=idOf(raw);if(id===null)return response({message:'Seller mail histories not found'},404);
 try{return await txn(async c=>{const row=await byId(c,id);if(!row)return response({message:'Seller mail histories not found'},404);await c.execute('DELETE FROM seller_mail_histories WHERE seller_mail_history_id=?',[id]);return response({message:'Seller mail histories deleted successfully'});});}catch{return unavailable();}
}
export async function deleteSelectedSellerMail(req:NextRequest){const blocked=sellerMailQaGate(req);if(blocked)return blocked;const body=await readBody(req);const ids=body?.ids;
 if(!Array.isArray(ids)||ids.length===0||ids.length>500)return response({message:'Please provide an array of IDs to update.'},400);
 const unique=[...new Set(ids.map(v=>idOf(String(v))))];if(unique.includes(null))return response({message:'Invalid mail history ID.'},400);
 try{return await txn(async c=>{const qs=unique.map(()=>'?').join(',');const [rows]=await c.query<Dict[]>(`SELECT seller_mail_history_id FROM seller_mail_histories WHERE seller_mail_history_id IN (${qs}) AND is_delete=0 FOR UPDATE`,unique);if(!rows.length)return response({message:'No enquiries found with the given IDs.'},404);await c.query(`UPDATE seller_mail_histories SET is_delete=1,updated_at=NOW() WHERE seller_mail_history_id IN (${qs})`,unique);return response({message:`${rows.length} enquiries marked as deleted.`});});}catch{return unavailable();}
}
export async function bulkResendFailedSellerMail(req:NextRequest,code:string){const blocked=sellerMailQaGate(req);if(blocked)return blocked;if(!code.trim()||!saneString(code))return response({message:'Invalid mail code.'},400);
 try{const changed=await txn(async c=>{const [rows]=await c.execute<ResultSetHeader>('UPDATE seller_mail_histories SET is_sent=0,is_failed=0,status=1,reason=NULL,updated_at=NOW() WHERE mail_code=? AND is_failed=1 AND is_delete=0',[code]);return rows.affectedRows;});
 if(!changed)return response({status:false,message:'No failed records found for this mail code.'},404);
 return response({status:true,message:`${changed} failed records moved to pending.`,updatedCount:changed,mailCode:code});
 }catch{return response({status:false,message:'Failed to process bulk resend request.'},503);}
}

/** QA-only resend to a locally hosted SMTP capture service; never contacts real outbound SMTP. */
export async function resendSellerMail(req:NextRequest,raw:string){
 const blocked=sellerMailQaGate(req);if(blocked)return blocked;const id=idOf(raw);if(id===null)return response({message:'Invalid mail history id.'},400);
 const env=process.env,host=(env.SOURCEINDIA_SELLER_MAIL_QA_SMTP_HOST??'').toLowerCase(),port=Number(env.SOURCEINDIA_SELLER_MAIL_QA_SMTP_PORT??0);
 if(!['localhost','127.0.0.1','::1'].includes(host)||!Number.isSafeInteger(port)||port<1||port>65535)return response({message:'Local QA SMTP capture server required.'},403);
 const db=database();if(!db)return unavailable();
 try{
  const [histories]=await db.execute<Dict[]>('SELECT seller_mail_history_id AS id,user_id,email_id,mail,is_failed,open_token FROM seller_mail_histories WHERE seller_mail_history_id=? LIMIT 1',[id]);
  const hist=histories[0];if(!hist)return response({message:'Mail history not found.'},404);
  if(n(hist.is_failed)!==1)return response({message:'Only failed emails can be resent.'},400);
  const [templates]=await db.execute<Dict[]>('SELECT subject,message FROM emails WHERE email_id=? LIMIT 1',[hist.email_id]);const tpl=templates[0];if(!tpl)return response({message:'Email template not found.'},404);
  const [users]=await db.execute<Dict[]>('SELECT fname,lname,email FROM users WHERE user_id=? LIMIT 1',[hist.user_id]);const u=users[0];
  const target=String(hist.mail||u?.email||'');if(!target)return response({message:'Recipient email not found.'},400);
  // Require a reserved test domain even when a local SMTP server is configured.
  if(!/^[^@\s]+@[^@\s]+\.(test|invalid|localhost)$/i.test(target))return response({message:'QA-only recipient email required.'},403);
  // The original interpolation of {{USER_PASSWORD}} exposed plaintext passwords. Deliberately suppress this unsafe token.
  const app=env.APP_URL??'',link=app?`<a href="${app}">Click and Login Account</a>`:'';
  let html=Buffer.isBuffer(tpl.message)?tpl.message.toString('utf8'):String(tpl.message??'');
  const openToken=String(hist.open_token||randomBytes(24).toString('hex'));
  html=html.replace(/\{\{\s*USER_NAME\s*\}\}/g,`${u?.fname||''} ${u?.lname||''}`.trim()).replace(/\{\{\s*USER_EMAIL\s*\}\}/g,target).replace(/\{\{\s*USER_PASSWORD\s*\}\}/g,'').replace(/\{\{\s*APP_URL\s*\}\}/g,app).replace(/\{\{\s*VERIFICATION_LINK\s*\}\}/g,link);
  const base=(env.ROOT_URL||'http://localhost:3000').replace(/\/$/,'');html+=`<img src="${base}/v2/api/seller_mail_histories/track-open/${encodeURIComponent(openToken)}" width="1" height="1" style="display:none;" alt="" />`;
  const transport=nodemailer.createTransport({host,port,secure:false,auth:{user:'',pass:''},connectionTimeout:3000,greetingTimeout:3000,socketTimeout:5000});
  try{await transport.sendMail({from:{name:'SourceIndia QA',address:env.SOURCEINDIA_SELLER_MAIL_QA_FROM||'no-reply@example.test'},to:target,subject:String(tpl.subject||''),html});}
  catch{return response({message:'Failed to resend mail.'},500);}
  finally{transport.close();}
  await txn(async c=>{await c.execute('UPDATE seller_mail_histories SET is_sent=1,is_failed=0,open_token=?,is_open=0,open_count=0,opened_at=NULL,last_open_ip=NULL,last_user_agent=NULL,mail_send_time=DATE_FORMAT(UTC_TIMESTAMP(),\'%Y-%m-%d %H:%i:%s\'),updated_at=NOW() WHERE seller_mail_history_id=?',[openToken,id]);});
  return response({message:'Mail resent successfully.'});
 }catch{return unavailable();}
}

/** A 1x1 transparent GIF is returned for all tokens, including unknown tokens. */
const PIXEL=Buffer.from('R0lGODlhAQABAPAAAAAAAAAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==','base64');
export async function trackSellerMailOpen(req:NextRequest,token:string){
 const headers={'Content-Type':'image/gif','Cache-Control':'no-cache, no-store, must-revalidate','Pragma':'no-cache','Expires':'0','X-Content-Type-Options':'nosniff'};
 // Pixel GET is a mutation in Express. Do not touch the original database by default.
 if(qaDatabase()&&process.env.SOURCEINDIA_SELLER_MAIL_QA_TRACKING_ENABLED==='1'&&/^[a-f0-9]{48}$/.test(token)){
  try{const db=database();if(db){const forwarded=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()??null,agent=req.headers.get('user-agent')??null;
   await db.execute('UPDATE seller_mail_histories SET is_open=1,open_count=COALESCE(open_count,0)+1,opened_at=COALESCE(opened_at,NOW()),last_open_ip=?,last_user_agent=?,updated_at=NOW() WHERE open_token=?',[forwarded,agent,token]);}
  }catch{/* legacy pixel returns success even after DB error */}
 }
 return new Response(new Uint8Array(PIXEL),{status:200,headers});
}
