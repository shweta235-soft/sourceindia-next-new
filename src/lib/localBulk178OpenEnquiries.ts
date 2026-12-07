/** BULK178: Original Express openEnquiriesRoutes Part 1 (11 operations).
 * This module intentionally DOES NOT invoke the original Sequelize/Express bridge.
 * `openenquiry-entry` is an original mutating GET and must use separate QA-only guards.
 */
import 'server-only';
import {productionWritesEnabled} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {RowDataPacket, ResultSetHeader, PoolConnection} from 'mysql2/promise';
import {randomInt, randomUUID} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {adminSessionCookie, readAdminSession} from '@/lib/adminSession';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

export type OpenEnquiryAction = 'list'|'front'|'user-chats'|'messages'|'entry'|'grid'|'count'|'count-user'|'detail'|'check-chats'|'delete';
type Raw = RowDataPacket;
const respond=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const id=(value:unknown)=>typeof value==='string' && /^[1-9]\d{0,14}$/.test(value) && Number.isSafeInteger(Number(value))?Number(value):null;
const queryInt=(value:string|null,def:number,max:number)=>value===null?def:(/^\d{1,8}$/.test(value)&&Number(value)>0&&Number(value)<=max?Number(value):null);
const row=(obj:Raw):Record<string,unknown>=>Object.fromEntries(Object.entries(obj).filter(([key])=>key!=='constructor'));
const localDb=()=>localAccountDatabase();
function gate(request:NextRequest,mutatingGet=false):Response|null{
 const env=process.env;
 const host=(env.DB_HOST??'').trim().toLowerCase();const dbName=(env.DB_NAME??'').trim();
 if(!productionWritesEnabled()&&(env.NODE_ENV==='production'||env.BULK178_WRITES_ENABLED!=='1'||env.BULK178_QA_DB_ACK!==dbName||!/(qa|test|sandbox)/i.test(dbName)||!['127.0.0.1','localhost','::1'].includes(host)))return respond({message:'Open enquiries writes are disabled outside isolated QA database.'},403);
 if(mutatingGet&&(productionWritesEnabled()||env.BULK178_MUTATING_GET_ACK!=='1'))return respond({message:'Mutating GET must be explicitly authorized.'},403);
 if(!readAdminSession(request.cookies.get(adminSessionCookie)?.value))return respond({message:'Admin session required.'},401);
 if(request.headers.get('origin')!==new URL(request.url).origin)return respond({message:'Same-origin request required.'},403);
 return null;
}
async function get<T extends RowDataPacket=Raw>(sql:string,params:(number|string)[]=[]):Promise<T[]>{
 const db=localDb();if(!db)throw new Error('LOCAL_DB_NOT_CONFIGURED');
 const [rows]=await db.execute<T[]>(sql,params);return rows;
}
const enquiryCols=`e.open_enquriy_id AS id,e.uuid,e.title,e.description,e.user_id,e.ip_address,e.is_home,e.status,e.is_delete,e.is_email,e.name,e.email,e.phone,e.company,e.created_at,e.updated_at`;
const enrichedCols=`,u.user_id AS joined_user_id,u.fname AS joined_fname,u.lname AS joined_lname,u.email AS joined_email,u.company_id AS joined_company_id,ci.organization_name AS joined_organization_name,ci.organization_slug AS joined_organization_slug,ui.file AS joined_company_logo`;
const joins=` LEFT JOIN users u ON u.user_id=e.user_id LEFT JOIN company_info ci ON ci.company_id=u.company_id LEFT JOIN upload_images ui ON ui.upload_image_id=ci.company_logo`;
function enquiryView(raw:Raw){
 const value=row(raw);
 const uid=value.joined_user_id;
 for(const k of ['joined_user_id','joined_fname','joined_lname','joined_email','joined_company_id','joined_organization_name','joined_organization_slug','joined_company_logo'])delete value[k];
 if(uid!==null&&uid!==undefined){
  value.fname=raw.joined_fname??'';value.lname=raw.joined_lname??'';
  value.email=raw.joined_email;value.company_id=raw.joined_company_id;
  value.organization_name=raw.joined_organization_name??null;
  value.company_logo=raw.joined_company_logo??null;
  value.organization_slug=raw.joined_organization_slug??null;
 }
 return value;
}
async function list(request:NextRequest,front=false){
 const sp=new URL(request.url).searchParams,filters:string[]=[];const values:(number|string)[]=[];
 for(const name of ['is_delete','is_home','user_id'] as const){
  const v=sp.get(name);if(v===null)continue;
  if(name==='user_id'){const n=id(v);if(!n)return respond({message:'Invalid user_id'},400);filters.push('e.user_id=?');values.push(n);}
  else {if(v!=='0'&&v!=='1')return respond({message:`Invalid ${name}`},400);filters.push(`e.${name}=?`);values.push(Number(v));}
 }
 const where=filters.length?' WHERE '+filters.join(' AND '):'';
 const rows=await get(`SELECT ${enquiryCols}${enrichedCols} FROM open_enquriys e${joins}${where} ORDER BY e.open_enquriy_id ${front?'DESC':'ASC'}`,values);
 return respond(rows.map(enquiryView));
}
async function count(){
 const rows=await get(`SELECT SUM(CASE WHEN is_delete=0 THEN 1 ELSE 0 END) AS total,SUM(CASE WHEN is_delete=1 THEN 1 ELSE 0 END) AS deleted FROM open_enquriys`);
 return respond({total:Number(rows[0]?.total??0),deleted:Number(rows[0]?.deleted??0)});
}
async function countUser(raw:string|undefined){
 // Express parseInt accepts trailing junk; strict positive integer avoids unexpected data access.
 const userId=id(raw);if(userId===null)return respond({error:'Invalid user_id'},400);
 const rows=await get('SELECT COUNT(*) AS total FROM open_enquriys WHERE user_id=? AND is_delete=0',[userId]);
 return respond({user_id:userId,totalOpenEnquiries:Number(rows[0]?.total??0)});
}
async function detail(raw:string|undefined){
 const enqId=id(raw);if(enqId===null)return respond({message:'Invalid open enquiry id'},400);
 const rows=await get(`SELECT ${enquiryCols},u.user_id AS joined_user_id,u.fname AS joined_fname,u.lname AS joined_lname,u.email AS joined_email,u.mobile AS joined_mobile,u.user_company AS joined_user_company,uf.file AS joined_image FROM open_enquriys e LEFT JOIN users u ON e.user_id=u.user_id LEFT JOIN upload_images uf ON uf.upload_image_id=u.file_id WHERE e.open_enquriy_id=? LIMIT 1`,[enqId]);
 if(!rows.length)return respond({message:'Open Enquiries not found'},404);
 const r=rows[0],value=row(r);
 for(const k of ['joined_user_id','joined_fname','joined_lname','joined_email','joined_mobile','joined_user_company','joined_image'])delete value[k];
 if(r.joined_user_id!==null&&r.joined_user_id!==undefined){value.fname=r.joined_fname;value.lname=r.joined_lname;value.email=r.joined_email;value.mobile=r.joined_mobile;value.user_company=r.joined_user_company;}
 value.user_image=r.joined_image??null;
 return respond(value);
}
async function messages(request:NextRequest){
 const sp=new URL(request.url).searchParams;const rawId=sp.get('enquiry_id');
 const enquiryId=rawId===null?null:id(rawId);if(rawId!==null&&enquiryId===null)return respond({message:'Invalid enquiry_id'},400);
 const rawReply=sp.get('replyUserId');const reply=rawReply===null?null:id(rawReply);if(rawReply!==null&&reply===null)return respond({message:'Invalid replyUserId'},400);
 const filters=[`c.enquiry_id ${enquiryId===null?'IS NULL':'=?'}`];const params:(number|string)[]=enquiryId===null?[]:[enquiryId];
 if(reply!==null){filters.push('c.reply_user_id=?');params.push(reply);}
 const rows=await get(`SELECT c.open_enquriychats_id AS id,c.uuid,c.message,c.user_id,c.enquiry_id,c.enquiry_user_id,c.reply_user_id,c.created_at,c.updated_at,u.user_id AS joined_user_id,u.fname AS joined_fname,u.lname AS joined_lname,u.email AS joined_email,u.company_id AS joined_company_id,e.title AS joined_title FROM open_enquriychats c LEFT JOIN users u ON u.user_id=c.user_id LEFT JOIN open_enquriys e ON e.open_enquriy_id=c.enquiry_id WHERE ${filters.join(' AND ')}`,params);
 return respond(rows.map(r=>{
  const x=row(r);for(const k of ['joined_user_id','joined_fname','joined_lname','joined_email','joined_company_id','joined_title'])delete x[k];
  if(r.joined_title!==null)x.OpenEnquiries={title:r.joined_title};
  if(r.joined_user_id!==null){x.fname=r.joined_fname;x.lname=r.joined_lname;x.email=r.joined_email;x.company_id=r.joined_company_id;x.organization_name=null;x.company_logo=null;x.organization_slug=null;}
  return x;
 }));
}
async function userChats(request:NextRequest){
 const sp=new URL(request.url).searchParams;const enqId=id(sp.get('enquiry_id'));
 if(enqId===null)return respond({message:'Invalid enquiry_id'},400);
 const [enquiry]=await get('SELECT user_id FROM open_enquriys WHERE open_enquriy_id=? LIMIT 1',[enqId]);
 const filters=['c.enquiry_id=?'];const args:(number|string)[]=[enqId];
 if(enquiry){if(enquiry.user_id===null){filters.push('c.user_id IS NOT NULL','c.enquiry_user_id IS NULL');}else{filters.push('c.user_id<>?','c.enquiry_user_id=?');args.push(Number(enquiry.user_id),Number(enquiry.user_id));}}
 // MySQL MAX(message) matches the original grouped Sequelize query, not the latest message.
 const rows=await get(`SELECT c.user_id,MAX(c.open_enquriychats_id) AS open_enquriychats_id,MAX(c.created_at) AS created_at,MAX(c.message) AS message,MAX(u.fname) AS fname,MAX(u.lname) AS lname,MAX(u.email) AS email,MAX(u.company_id) AS company_id,MAX(e.title) AS title FROM open_enquriychats c LEFT JOIN users u ON u.user_id=c.user_id LEFT JOIN open_enquriys e ON e.open_enquriy_id=c.enquiry_id WHERE ${filters.join(' AND ')} GROUP BY c.user_id`,args);
 return respond(rows.map(r=>({user_id:r.user_id,open_enquriychats_id:r.open_enquriychats_id,created_at:r.created_at,message:r.message,OpenEnquiries:{title:r.title},fname:r.fname??'',lname:r.lname??'',email:r.email??null,company_id:r.company_id??null,organization_name:null,company_logo:null,organization_slug:null})));
}
const sortable:{[name:string]:string}={id:'e.open_enquriy_id',title:'e.title',created_at:'e.created_at',updated_at:'e.updated_at',name:'e.name',email:'e.email',phone:'e.phone',description:'e.description',company:'e.company'};
function sqlDate(date:Date){const pad=(x:number)=>String(x).padStart(2,'0');return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;}
function dateWindow(sp:URLSearchParams):{start:string,end:string}|null|false{
 const raw=sp.get('dateRange');if(!raw)return null;
 const range=raw.toLowerCase().replace(/\s+/g,'');const now=new Date();const start=new Date(now),end=new Date(now);
 const midnight=(d:Date)=>{d.setHours(0,0,0,0);return d;};
 const endDay=(d:Date)=>{d.setHours(23,59,59,999);return d;};
 if(range==='today'){midnight(start);}else if(range==='yesterday'){start.setDate(start.getDate()-1);midnight(start);end.setDate(end.getDate()-1);endDay(end);}
 else if(range==='last7days'){start.setDate(start.getDate()-6);midnight(start);}else if(range==='last30days'){start.setDate(start.getDate()-29);midnight(start);}
 else if(range==='thismonth'){start.setDate(1);midnight(start);}else if(range==='lastmonth'){start.setDate(1);start.setMonth(start.getMonth()-1);midnight(start);end.setDate(0);endDay(end);}
 else if(range==='customrange'){
  const a=sp.get('startDate'),b=sp.get('endDate');if(!a||!b||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(a)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(b))return false;
  const aDate=new Date(`${a}T00:00:00`),bDate=new Date(`${b}T00:00:00`);if(!Number.isFinite(aDate.getTime())||!Number.isFinite(bDate.getTime())||aDate.getTime()>bDate.getTime())return false;
  midnight(aDate);endDay(bDate);return {start:sqlDate(aDate),end:sqlDate(bDate)};
 }
 else if(/^\d{1,4}$/.test(range)&&Number(range)>=1&&Number(range)<=3650){start.setDate(start.getDate()-(Number(range)-1));midnight(start);}
 else return false;
 return {start:sqlDate(start),end:sqlDate(end)};
}
async function grid(request:NextRequest){
 const sp=new URL(request.url).searchParams;
 const page=queryInt(sp.get('page'),1,1000000),limit=queryInt(sp.get('limit'),10,100);
 if(page===null||limit===null)return respond({message:'Invalid pagination'},400);
 const offset=(page-1)*limit;
 const direction=sp.get('sort')==='ASC'?'ASC':sp.get('sort')==='DESC'?'DESC':'ASC';
 const rawSort=sp.get('sortBy')??'id';const order=sortable[rawSort]?`${sortable[rawSort]} ${direction}`:'e.open_enquriy_id DESC';
 const deleted=sp.get('getDeleted')==='true'?1:0;
 const conditions=['e.is_delete=?'];const args:(string|number)[]=[deleted];
 const uid=sp.get('user_id');if(uid){const parsed=id(uid);if(!parsed)return respond({message:'Invalid user_id'},400);conditions.push('e.user_id=?');args.push(parsed);}
 const dates=dateWindow(sp);if(dates===false)return respond({message:'Invalid date range'},400);
 if(dates){conditions.push('e.created_at>=? AND e.created_at<=?');args.push(dates.start,dates.end);}
 const search=sp.get('search')??'';if(search.length>255)return respond({message:'Search too long'},400);
 if(search){conditions.push('('+['title','name','email','phone','description','company'].map(s=>`e.${s} LIKE ?`).join(' OR ')+')');for(let i=0;i<6;i++)args.push('%'+search+'%');}
 const clause=conditions.join(' AND ');
 const [totals,rows]=await Promise.all([
  get(`SELECT COUNT(*) AS total FROM open_enquriys e WHERE ${clause}`,args),
  get(`SELECT ${enquiryCols},u.fname AS joined_fname,u.lname AS joined_lname,u.email AS joined_email,u.mobile AS joined_mobile,u.is_seller AS joined_seller FROM open_enquriys e LEFT JOIN users u ON u.user_id=e.user_id WHERE ${clause} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`,args),
 ]);
 const total=Number(totals[0]?.total??0);
 return respond({data:rows.map(r=>({id:r.id,user_id:r.user_id,title:r.title,name:r.joined_fname!==null?[r.joined_fname,r.joined_lname].filter(Boolean).join(' '):r.name,email:r.email||r.joined_email||null,phone:r.phone||r.joined_mobile||null,description:r.description,company:r.company,is_home:r.is_home,is_delete:r.is_delete,user_type:r.joined_fname!==null?r.joined_seller:null,created_at:r.created_at,updated_at:r.updated_at})),totalRecords:total,filteredRecords:total});
}
async function parseBody(request:NextRequest):Promise<Record<string,unknown>|null>{
 const length=request.headers.get('content-length');if(length&&(!/^\d+$/.test(length)||Number(length)>65536))return null;
 try{const data:unknown=await request.json();return data&&typeof data==='object'&&!Array.isArray(data)?data as Record<string,unknown>:null;}catch{return null;}
}
async function checkChats(request:NextRequest){
 const denied=gate(request);if(denied)return denied;
 const body=await parseBody(request);const enquiryId=id(String(body?.id??''));
 const user=body?.user&&typeof body.user==='object'&&!Array.isArray(body.user)?body.user as Record<string,unknown>:null;
 const userId=id(String(user?.id??''));
 if(!enquiryId||!userId)return respond({error:'Invalid enquiry or user id'},400);
 const db=localDb();if(!db)return respond({message:'Local database not configured.'},503);
 const conn=await db.getConnection();let tx=false;
 try{
  await conn.beginTransaction();tx=true;
  // Parent row lock serializes concurrent check/create operations for an enquiry.
  const [enquiry]=await conn.execute<Raw[]>('SELECT user_id FROM open_enquriys WHERE open_enquriy_id=? LIMIT 1 FOR UPDATE',[enquiryId]);
  const [existing]=await conn.execute<Raw[]>('SELECT open_enquriychats_id FROM open_enquriychats WHERE enquiry_id=? AND user_id=? LIMIT 1 FOR UPDATE',[enquiryId,userId]);
  if(existing.length){await conn.commit();tx=false;return respond({success:2,enquiry_id:enquiryId});}
  if(!enquiry.length){await conn.rollback();tx=false;return respond({error:'Enquiry not found'},404);}
  await conn.execute<ResultSetHeader>(`INSERT INTO open_enquriychats (uuid,message,user_id,enquiry_user_id,enquiry_id,reply_user_id,created_at,updated_at) VALUES (?,'Hii',?,?,?,?,NOW(),NOW())`,[randomUUID(),userId,enquiry[0].user_id,enquiryId,userId]);
  await conn.commit();tx=false;return respond({success:1,enquiry_id:enquiryId});
 }catch{return respond({error:'DB error'},500);}finally{if(tx)try{await conn.rollback();}catch{}conn.release();}
}
async function destroy(request:NextRequest,raw:string|undefined){
 const denied=gate(request);if(denied)return denied;const key=id(raw);if(!key)return respond({message:'Invalid open enquiry id'},400);
 const db=localDb();if(!db)return respond({message:'Local database not configured.'},503);
 const conn=await db.getConnection();let tx=false;
 try{await conn.beginTransaction();tx=true;
  const [exists]=await conn.execute<Raw[]>('SELECT open_enquriy_id FROM open_enquriys WHERE open_enquriy_id=? FOR UPDATE',[key]);
  if(!exists.length){await conn.rollback();tx=false;return respond({message:'Open Enquiries not found'},404);}
  await conn.execute<ResultSetHeader>('DELETE FROM open_enquriys WHERE open_enquriy_id=?',[key]);
  await conn.commit();tx=false;return respond({message:'Open Enquiries deleted successfully'});
 }catch{return respond({error:'Open Enquiries delete failed'},500);}finally{if(tx)try{await conn.rollback();}catch{}conn.release();}
}
/** Original GET /openenquiry-entry creates users and companies. Disabled without explicit QA-only GET acknowledgement. */
async function backfill(request:NextRequest){
 const denied=gate(request,true);if(denied)return denied;
 const db=localDb();if(!db)return respond({message:'Local database not configured.'},503);
 const conn=await db.getConnection();let tx=false;
 try{
  await conn.beginTransaction();tx=true;
  const [rows]=await conn.execute<Raw[]>('SELECT open_enquriy_id,name,email,phone,company FROM open_enquriys WHERE user_id IS NULL ORDER BY open_enquriy_id ASC FOR UPDATE');
  let processed=0;
  for(const r of rows){
   const name=typeof r.name==='string'?r.name.trim():'';
   const email=typeof r.email==='string'?r.email.trim().toLowerCase():'';
   const company=typeof r.company==='string'?r.company.trim():'';
   if(!name||!email||!company)continue;
   const [companies]=await conn.execute<Raw[]>('SELECT company_id AS id FROM company_info WHERE organization_name=? LIMIT 1 FOR UPDATE',[company]);
   let companyId:number;
   if(companies.length)companyId=Number(companies[0].id);
   else {const [made]=await conn.execute<ResultSetHeader>('INSERT INTO company_info (uuid,organization_name,created_at,updated_at) VALUES (?,?,NOW(),NOW())',[randomUUID(),company]);companyId=made.insertId;}
   const [users]=await conn.execute<Raw[]>('SELECT user_id AS id FROM users WHERE email=? LIMIT 1 FOR UPDATE',[email]);
   let userId:number;
   if(users.length)userId=Number(users[0].id);
   else {
    const password=`SI${new Date().getFullYear()}${randomInt(1000,10000)}`;
    const hashed=await bcrypt.hash(password,10);
    const [made]=await conn.execute<ResultSetHeader>(`INSERT INTO users (fname,lname,step,mode,company_id,email,user_company,password,real_password,city,address,remember_token,is_seller,status,payment_status,is_approve,is_email_verify,featured_company,is_intrest,website,products,request_admin,created_at,updated_at) VALUES (?,'',0,0,?,?,?,?,'','','','',0,1,1,0,0,0,0,'','',0,NOW(),NOW())`,[name,companyId,email,company,hashed]);
    userId=made.insertId;
   }
   await conn.execute<ResultSetHeader>('UPDATE open_enquriys SET user_id=?,updated_at=NOW() WHERE open_enquriy_id=?',[userId,r.open_enquriy_id]);
   processed++;
  }
  await conn.commit();tx=false;
  return respond({message:'Open enquiries processed successfully',processed});
 }catch{return respond({error:'Open enquiries processing failed'},500);}finally{if(tx)try{await conn.rollback();}catch{}conn.release();}
}
export async function bulk178OpenEnquiry(request:NextRequest,action:OpenEnquiryAction,rawId?:string):Promise<Response>{
 try{
  if(!localDb())return respond({message:'Local database not configured.'},503);
  switch(action){
   case 'list':return await list(request);
   case 'front':return await list(request,true);
   case 'count':return await count();
   case 'count-user':return await countUser(rawId);
   case 'detail':return await detail(rawId);
   case 'messages':return await messages(request);
   case 'user-chats':return await userChats(request);
   case 'grid':return await grid(request);
   case 'check-chats':return await checkChats(request);
   case 'delete':return await destroy(request,rawId);
   case 'entry':return await backfill(request);
  }
 }catch{return respond({error:'Open enquiries request failed'},500);}
}
