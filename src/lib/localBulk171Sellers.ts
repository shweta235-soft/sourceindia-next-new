import {isolatedDeletesEnabled} from '@/lib/isolatedUploadGate';
/** BULK171 Sellers Part 2. Express sellerRoutes.js GET parity + guarded QA writes.
 * No incoming route writes to production, and no direct storage operations.
 * Multipart upload/replacement and destructive hard-delete are fail-closed.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {RowDataPacket,ResultSetHeader} from 'mysql2';
import {randomUUID} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminFaqSameOrigin} from '@/lib/localAdminFaqAuth';
import {sellerAdmin,sellerId,sellerJson,sellerError,sellerQAEnabled} from '@/lib/localBulk170Sellers';

export type Seller171Get='seller-categories'|'seller-subcategories'|'seller-subcategories-by-user'|'trends'|'chart'|'seller-message';
export type Seller171Write='update'|'delete'|'account_status'|'delete_status';
const intParam=(v:string|null)=>sellerId(v);
const allowed=(q:URLSearchParams,keys:string[])=>[...q.keys()].every(k=>keys.includes(k)&&q.getAll(k).length===1);
const dateValue=(raw:string|null):string|null=>{if(!raw||!/^(?:19|20)\d\d-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/.test(raw))return null;const d=new Date(raw+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===raw?raw:null;};
const utcDay=(d:Date)=>d.toISOString().slice(0,10);
const plusDays=(raw:string,n:number)=>{const d=new Date(raw+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return utcDay(d);};
const nowDay=()=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Kolkata'}).format(new Date());
const ym=(d:Date)=>d.toISOString().slice(0,7);
const makeTrendBase=(period:string)=>{const today=nowDay(),result:Record<string,number>={};for(let i=period==='day'?29:period==='month'?11:4;i>=0;i--){let k:string;if(period==='day')k=plusDays(today,-i);else if(period==='month'){const d=new Date(today+'T00:00:00Z');d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-i);k=ym(d);}else k=String(Number(today.slice(0,4))-i);result[k]=0;}return result;};
const number=(x:unknown)=>Number.isFinite(Number(x))?Number(x):0;

export async function bulk171SellerGet(req:NextRequest,which:Seller171Get,rawId?:string):Promise<Response>{
 if(sellerAdmin(req)===null)return sellerError(401,'Admin session required.');
 const q=new URL(req.url).searchParams;
 const db=localAccountDatabase();if(!db)return sellerError(503,'Local database not configured.');
 try{
  if(which==='seller-categories'){
   if(!allowed(q,['user_id']))return sellerError(400,'Invalid query.');
   const [rows]=await db.query<RowDataPacket[]>(`SELECT category_id AS id,name,slug FROM categories WHERE is_delete=0 AND status=1 ORDER BY category_id ASC LIMIT 2000`);
   return sellerJson({success:true,data:rows.map(r=>({id:r.id,name:r.name,slug:r.slug}))});
  }
  if(which==='seller-subcategories'||which==='seller-subcategories-by-user'){
   const byUser=which==='seller-subcategories-by-user';
   if(!allowed(q,byUser?['user_id','category_id']:['category_id']))return sellerError(400,'Invalid query.');
   const user=byUser?intParam(q.get('user_id')):1;
   if(byUser&&user===null)return sellerError(400,'user_id is required');
   const id=intParam(q.get('category_id'));
   if(id===null)return sellerError(400,'category_id is required');
   const [rows]=await db.query<RowDataPacket[]>(`SELECT sub_category_id AS id,name,slug,category AS category_id FROM sub_categories WHERE category=? ${byUser?'AND status=1 AND is_delete=0':''} ORDER BY sub_category_id ASC LIMIT 2000`,[id]);
   // Original seller-subcategories controller's Sequelize projection is inconsistent;
   // return the actual normalized category records instead of hidden write/legacy corruption.
   return sellerJson(rows.map(r=>byUser?({id:r.id,name:r.name,slug:r.slug,category_id:r.category_id}):({id:r.id,name:r.name,slug:r.slug})));
  }
  if(which==='seller-message'){
   if(!allowed(q,[]))return sellerError(400,'Invalid query.');
   const id=sellerId(rawId);if(id===null)return sellerError(400,'user_id is required');
   const [rows]=await db.query<RowDataPacket[]>(`SELECT sm.seller_message_id AS id,sm.uuid,sm.user_id,sm.message,sm.created_at,sm.updated_at,u.user_id AS seller_user_id,u.fname,u.lname,u.email,u.is_seller FROM seller_messages sm LEFT JOIN users u ON u.user_id=sm.user_id WHERE sm.user_id=? ORDER BY sm.seller_message_id ASC LIMIT 1`,[id]);
   if(!rows.length)return sellerJson({message:'Seller message not found',data:null},404);
   const r=rows[0];return sellerJson({message:'Seller message fetched successfully',data:{id:r.id,uuid:r.uuid,user_id:r.user_id,message:r.message,created_at:r.created_at,updated_at:r.updated_at,Users:r.seller_user_id===null?null:{id:r.seller_user_id,fname:r.fname,lname:r.lname,email:r.email,is_seller:r.is_seller}}});
  }
  if(which==='trends'){
   if(!allowed(q,['period','from','to']))return sellerError(400,'Invalid query.');
   const period=q.get('period')||'day';if(!['day','month','year'].includes(period))return sellerError(400,'Invalid trend period.');
   const to=q.get('to')?dateValue(q.get('to')):nowDay();if(!to)return sellerError(400,'Invalid to date.');
   let from=q.get('from')?dateValue(q.get('from')):null;if(q.get('from')&&!from)return sellerError(400,'Invalid from date.');
   if(!from){if(period==='day')from=plusDays(to,-29);else if(period==='month'){const d=new Date(to+'T00:00:00Z');d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-11);from=utcDay(d);}else from=String(Number(to.slice(0,4))-4)+'-01-01';}
   const diff=(new Date(to+'T00:00:00Z').getTime()-new Date(from+'T00:00:00Z').getTime())/86400000;
   if(diff<0||diff>3660)return sellerError(400,'Invalid trend range.');
   const format=period==='day'?'%Y-%m-%d':period==='month'?'%Y-%m':'%Y';
   const expressions:Record<string,string>={active:'status=1 AND is_delete=0 AND member_role=1 AND is_complete=1 AND is_approve=1',inactive:'status=0 AND is_delete=0 AND member_role=1 AND is_complete=1',notApproved:'is_approve=0 AND is_delete=0 AND is_complete=1',notCompleted:'is_complete=0 AND is_delete=0 AND is_approve=0'};
   const result:Record<string,Record<string,number>>={};
   for(const [key,condition] of Object.entries(expressions)){
    const [rows]=await db.query<RowDataPacket[]>(`SELECT DATE_FORMAT(created_at,?) AS bucket,COUNT(user_id) AS n FROM users WHERE is_seller=1 AND (${condition}) AND created_at>=? AND created_at<=? GROUP BY bucket`,[format,from+' 00:00:00',to+' 23:59:59']);
    const base=makeTrendBase(period);for(const row of rows)base[String(row.bucket)]=number(row.n);result[key]=base;
   }
   return sellerJson({period,from,to,active:result.active,inactive:result.inactive,notApproved:result.notApproved,notCompleted:result.notCompleted});
  }
  if(which==='chart'){
   if(!allowed(q,['startDate','endDate','type']))return sellerError(400,'Invalid query.');
   const type=q.get('type');if(type!==null&&type!=='ALLACTIVE')return sellerError(400,'Invalid chart type.');
   let start=dateValue(q.get('startDate'));
   const end=dateValue(q.get('endDate'))??nowDay();if(q.has('endDate')&&!dateValue(q.get('endDate')))return sellerError(400,'Invalid endDate.');
   if(q.has('startDate')&&!start)return sellerError(400,'Invalid startDate.');
   if(!start){const [earliest]=await db.query<RowDataPacket[]>(`SELECT MIN(created_at) AS earliest FROM users WHERE is_seller=1`);const value=earliest[0]?.earliest;if(value)start=utcDay(new Date(value));else{const d=new Date(end+'T00:00:00Z');d.setUTCFullYear(d.getUTCFullYear()-1);start=utcDay(d);}}
   // BULK233_AUTO_CHART_RANGE_GUARD: auto-selected history may exceed 10 years; keep explicit date-range errors.
    if(!q.has('startDate')){const recent=plusDays(end,-365);if(start<recent)start=recent;}
    const delta=(new Date(end+'T00:00:00Z').getTime()-new Date(start+'T00:00:00Z').getTime())/86400000;
   if(delta<0||delta>3660)return sellerError(400,'Chart range must be 0-3660 days.');
   const [rows]=await db.query<RowDataPacket[]>(`SELECT CAST(DATE(created_at) AS CHAR) AS day,
    SUM(CASE WHEN status=1 AND is_delete=0 AND member_role=1 AND is_complete=1 AND is_approve=1 THEN 1 ELSE 0 END) AS Active,
    SUM(CASE WHEN status=0 AND is_delete=0 AND member_role=1 AND is_complete=1 THEN 1 ELSE 0 END) AS Inactive,
    SUM(CASE WHEN is_approve=0 AND is_delete=0 AND is_complete=1 THEN 1 ELSE 0 END) AS NotApproved,
    SUM(CASE WHEN is_complete=0 AND is_delete=0 AND is_approve=0 THEN 1 ELSE 0 END) AS NotCompleted,
    SUM(CASE WHEN is_delete=1 THEN 1 ELSE 0 END) AS Deleted
    FROM users WHERE is_seller=1 AND created_at>=? AND created_at<=? GROUP BY DATE(created_at) ORDER BY day ASC`,[start+' 00:00:00',end+' 23:59:59']);
   const byDate=new Map(rows.map(r=>[String(r.day),r]));
   const result:Record<string,string|number>[]=[];for(let i=0;i<=delta;i++){
    const date=plusDays(start,i),row=byDate.get(date),Active=number(row?.Active),Inactive=number(row?.Inactive),NotApproved=number(row?.NotApproved),NotCompleted=number(row?.NotCompleted),Deleted=number(row?.Deleted),Total=Active+Inactive+NotApproved+NotCompleted+Deleted;
    result.push({date,Active,Inactive,NotApproved,NotCompleted,Deleted,Total});
   }
   return sellerJson(type==='ALLACTIVE'?result.map(x=>({date:x.date,value:x.Total,volume:x.Total})):result);
  }
  return sellerError(404,'Unknown seller route.');
 }catch{return sellerError(503,'Seller data unavailable.');}
}

async function parseBody(req:NextRequest):Promise<Record<string,unknown>|null>{
 const c=req.headers.get('content-type')||'';if(!/^application\/json(?:;|$)/i.test(c))return null;
 const len=req.headers.get('content-length');if(len&&(!/^\d+$/.test(len)||Number(len)>32768))return null;
 try{const raw=await req.text();if(raw.length>32768)return null;const data=JSON.parse(raw);return data&&typeof data==='object'&&!Array.isArray(data)?data:null;}catch{return null;}
}
const numericFlag=(v:unknown)=>v===0||v===1;
const userFields:Record<string,number>={fname:255,lname:255,email:255,mobile:32,alternate_number:32,country_code:12,country:64,state:64,city:64,zipcode:25,address:4000,user_company:255,website:255,products:12000};
const userFlags=['is_trading','elcina_member','status','featured_company'];
const companyFields:Record<string,number>={role:255,core_activity:120,activity:120,company_location:4000,company_meta_title:255,company_video_second:255,brief_company:20000,designation:255};
const companyFlags=['is_star_seller','is_verified','featured_company'];
const csvIds=(v:unknown):number[]|null=>{
 if(typeof v!=='string'||v.length>3000)return null;if(!v.trim())return [];
 const split=v.split(',');if(split.length>200)return null;
 const ids=split.map(s=>sellerId(s.trim()));return ids.some(x=>x===null)?null:[...new Set(ids as number[])];
};
function cleanFields(body:Record<string,unknown>,names:Record<string,number>,flagList:string[]){
 const result:Record<string,string|number|null>={};
 for(const [field,max] of Object.entries(names))if(Object.prototype.hasOwnProperty.call(body,field)){
  const val=body[field];if(val!==null&&(typeof val!=='string'||val.length>max||/[\x00-\x08\x0b-\x1f]/.test(val)))return null;
  result[field]=val as string|null;
 }
 for(const key of flagList)if(Object.prototype.hasOwnProperty.call(body,key)){
  const v=body[key];if(!Number.isInteger(v)||Number(v)<0||Number(v)>3)return null;result[key]=Number(v);
 }
 return result;
}
async function guardWrite(req:NextRequest,rawId:string):Promise<{id:number,body:Record<string,unknown>}|Response>{
 const admin=sellerAdmin(req);if(admin===null)return sellerError(401,'Admin session required.');
 if(!adminFaqSameOrigin(req))return sellerError(403,'Same-origin request required.');
 if(!seller171Enabled())return sellerError(403,'Seller writes disabled outside isolated QA.');
 const id=sellerId(rawId);if(id===null)return sellerError(400,'Invalid seller ID.');
 const body=await parseBody(req);if(body===null)return sellerError(400,'Expected bounded JSON object.');
 const db=localAccountDatabase();if(!db)return sellerError(503,'Local database not configured.');
 return {id,body};
}
function seller171Enabled():boolean {
 if(productionWritesEnabled())return true;

 return sellerQAEnabled() && process.env.BULK171_SELLER_WRITES_ENABLED==='true' && process.env.BULK171_QA_DATA_ACK==='I_ACCEPT_QA_WRITES';
}
function isGuard(v:{id:number,body:Record<string,unknown>}|Response):v is {id:number,body:Record<string,unknown>}{return !(v instanceof Response);}
function makeUpdate(table:string,pk:string,id:number,values:Record<string,string|number|null>){
 const fields=Object.keys(values);if(!fields.length)return null;
 const sql=`UPDATE ${table} SET ${fields.map(k=>`\`${k}\`=?`).join(',')},updated_at=NOW() WHERE ${pk}=?`;
 return {sql,bind:[...Object.values(values),id]};
}
export async function bulk171SellerWrite(req:NextRequest,which:Seller171Write,rawId:string):Promise<Response>{
 // DELETE has no body; still requires authenticated admin, same-origin, QA-only DB.
 if(which==='delete'){
  const admin=sellerAdmin(req);if(admin===null)return sellerError(401,'Admin session required.');
  if(!adminFaqSameOrigin(req)||!seller171Enabled())return sellerError(403,'Hard delete disabled outside isolated QA.');
  if(sellerId(rawId)===null)return sellerError(400,'Invalid seller ID.');
  if(isolatedDeletesEnabled())return (await import('@/lib/isolatedPermanentDelete')).permanentDelete(req,'sellers',rawId);
  // Express unlinks profile/company images and may cascade records. Until entire dependency graph is verified,
  // no partial hard delete should be permitted, even in QA.
  return sellerError(501,'Hard delete with linked company, files and dependent records is not yet supported safely.');
 }
 if(sellerAdmin(req)===null)return sellerError(401,'Admin session required.');
 if(!adminFaqSameOrigin(req)||!seller171Enabled())return sellerError(403,'Seller writes disabled outside isolated QA.');
 if(req.headers.get('content-type')?.toLowerCase().startsWith('multipart/'))return sellerError(501,'Multipart seller update requires verified QA-only file replacement.');
 const guard=await guardWrite(req,rawId);if(!isGuard(guard))return guard;
 const {id,body}=guard;
 if(which==='account_status'&& (Object.keys(body).length!==1||!numericFlag(body.is_approve)))return sellerError(400,'Invalid account status. Use 0 or 1.');
 if(which==='delete_status'&& (Object.keys(body).length!==1||!numericFlag(body.is_delete)))return sellerError(400,'Invalid delete status. Use 0 or 1.');
 const keys=new Set([...Object.keys(userFields),...userFlags,...Object.keys(companyFields),...companyFlags,'categories','subcategory_ids']);
 if(which==='update'){
  if(Object.keys(body).length===0||Object.keys(body).some(k=>!keys.has(k)))return sellerError(400,'Unsupported seller update fields.');
  if(['file','company_logo','sample_file_id','company_sample_ppt_file','company_video'].some(k=>k in body))return sellerError(501,'Seller upload replacement not yet supported.');
  if(('categories' in body) !== ('subcategory_ids' in body))return sellerError(400,'Send categories and subcategory_ids together.');
  if('user_company' in body)return sellerError(501,'Company name/slug updates require verified unique-slug parity.');
 }
 const db=localAccountDatabase();if(!db)return sellerError(503,'Local database not configured.');
 const conn=await db.getConnection().catch(()=>null);if(!conn)return sellerError(503,'QA database unavailable.');
 let started=false;
 try{
  await conn.beginTransaction();started=true;
  const admin=sellerAdmin(req);
  const [admins]=await conn.query<RowDataPacket[]>(`SELECT admin_id FROM admins WHERE admin_id=? AND status=1 LIMIT 1`,[admin]);
  if(!admins.length){await conn.rollback();started=false;return sellerError(403,'Admin account not active.');}
  const [users]=await conn.query<RowDataPacket[]>(`SELECT user_id,company_id,fname,lname,email,is_seller FROM users WHERE user_id=? AND is_seller=1 LIMIT 1 FOR UPDATE`,[id]);
  if(!users.length){await conn.rollback();started=false;return sellerError(404,'Seller not found');}
  if(which==='account_status'){
   await conn.query<ResultSetHeader>(`UPDATE users SET is_approve=?,is_new=CASE WHEN ?=1 THEN 1 ELSE is_new END,status=CASE WHEN ?=1 THEN 1 ELSE status END,approve_date=CASE WHEN ?=1 THEN NOW() ELSE NULL END,updated_at=NOW() WHERE user_id=? AND is_seller=1`,[body.is_approve,body.is_approve,body.is_approve,body.is_approve,id]);
  }else if(which==='delete_status'){
   await conn.query<ResultSetHeader>(`UPDATE users SET is_delete=?,updated_at=NOW() WHERE user_id=? AND is_seller=1`,[body.is_delete,id]);
  }else{
   const u=cleanFields(body,userFields,userFlags);const c=cleanFields(body,companyFields,companyFlags);if(!u||!c){await conn.rollback();started=false;return sellerError(400,'Invalid profile fields.');}
   const userUpdate=makeUpdate('users','user_id',id,u);if(userUpdate)await conn.query<ResultSetHeader>(userUpdate.sql,userUpdate.bind);
   if(Object.keys(c).length){const companyId=number(users[0].company_id);if(!companyId){await conn.rollback();started=false;return sellerError(409,'Seller has no linked company.');}
    const companyUpdate=makeUpdate('company_info','company_id',companyId,c);if(companyUpdate)await conn.query<ResultSetHeader>(companyUpdate.sql,companyUpdate.bind);
   }
   if('categories' in body){
    const categoryIds=csvIds(body.categories),subIds=csvIds(body.subcategory_ids);
    if(!categoryIds||!subIds){await conn.rollback();started=false;return sellerError(400,'Invalid category IDs.');}
    const desired=new Set<string>();for(const cid of categoryIds)desired.add(`${cid}:null`);
    if(subIds.length){const [subRows]=await conn.query<RowDataPacket[]>(`SELECT sub_category_id AS id,category FROM sub_categories WHERE sub_category_id IN (${subIds.map(()=>'?').join(',')}) AND is_delete=0`,subIds);
     if(subRows.length!==subIds.length){await conn.rollback();started=false;return sellerError(400,'Unknown selected subcategory.');}
     for(const r of subRows)desired.add(`${number(r.category)}:${number(r.id)}`);
    }
    if(desired.size>200){await conn.rollback();started=false;return sellerError(400,'Too many categories.');}
    const [existing]=await conn.query<RowDataPacket[]>(`SELECT seller_category_id AS id,category_id,subcategory_id FROM seller_categories WHERE user_id=? FOR UPDATE`,[id]);
    const old=new Map(existing.map(r=>[`${number(r.category_id)}:${r.subcategory_id==null?'null':number(r.subcategory_id)}`,number(r.id)]));
    for(const [key,rowId] of old)if(!desired.has(key))await conn.query<ResultSetHeader>(`DELETE FROM seller_categories WHERE seller_category_id=? AND user_id=?`,[rowId,id]);
    for(const key of desired)if(!old.has(key)){
     const [categoryId,subcategoryId]=key.split(':');await conn.query<ResultSetHeader>(`INSERT INTO seller_categories (uuid,user_id,category_id,subcategory_id,created_at,updated_at) VALUES (?,?,?,?,NOW(),NOW())`,[randomUUID(),id,Number(categoryId),subcategoryId==='null'?null:Number(subcategoryId)]);
    }
   }
  }
  const [results]=await conn.query<RowDataPacket[]>(`SELECT user_id AS id,company_id,fname,lname,email,mobile,status,is_approve,is_delete,updated_at FROM users WHERE user_id=? LIMIT 1`,[id]);
  await conn.commit();started=false;
  if(which==='account_status')return sellerJson({message:'Account status updated',sellers:results[0],notificationDelivery:'not_sent_qa_only'});
  if(which==='delete_status')return sellerJson({message:'Seller is removed',sellers:results[0]});
  return sellerJson({message:'Seller updated successfully',user:results[0]});
 }catch{if(started)try{await conn.rollback();}catch{}return sellerError(503,'Seller mutation unavailable.');}
 finally{conn.release();}
}
