/** BULK170: Sellers Part 1, original Express sellerRoutes.js.
 * Admin-only read API with narrowly scoped, default-deny QA writes.
 * Credential fields are not selected. Some legacy getters expose credentials:
 * that behavior is intentionally not replicated.
 * Production database writes are never enabled.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type { NextRequest } from 'next/server';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';
import { adminSessionCookie, readAdminSession } from '@/lib/adminSession';
import { adminFaqSameOrigin } from '@/lib/localAdminFaqAuth';
import { localAccountDatabase } from '@/lib/localAccountDatabase';

export type SellerRead = 'list'|'count'|'server-side'|'filtered'|'designations'|'nature_business'|'with-messages'|'detail';
export type SellerWrite = 'delete-selected'|'status';
export const sellerJson=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
export const sellerError=(code:number,msg:string)=>sellerJson({message:msg},code);
export const sellerId=(v:string|null|undefined):number|null=>v!==undefined&&v!==null&&/^[1-9]\d{0,14}$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;
export function sellerAdmin(req:NextRequest):number|null {
 const session=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
 return sellerId(session?.id===undefined?null:String(session.id));
}
export function sellerQAEnabled():boolean {
 if(productionWritesEnabled())return true;

 const host=(process.env.DB_HOST??'').trim().toLowerCase();const db=(process.env.DB_NAME??'').trim();
 return process.env.NODE_ENV!=='production' && process.env.BULK170_SELLER_WRITES_ENABLED==='true'
 &&process.env.BULK170_QA_DATA_ACK==='I_ACCEPT_QA_WRITES'
 &&['localhost','127.0.0.1','::1'].includes(host)
 &&/(^|[_-])(qa|test|sandbox)([_-]|$)/i.test(db);
}
export const sellerClean=(v:string|null,max=150):string|null=>v===null?'':v.length<=max&&!/[\x00-\x1f]/.test(v)?v:null;
const like=(v:string)=>'%'+v.replace(/[!%_]/g,c=>'!'+c)+'%';
const pageNumber=(raw:string|null,defaultValue:number,max:number)=>raw===null?defaultValue:/^[1-9]\d{0,7}$/.test(raw)&&Number(raw)<=max?Number(raw):null;
const isoDay=(v:string|null)=>{if(!v||!/^\d{4}-\d{2}-\d{2}$/.test(v))return null;const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v?v:null;};
const todayIST=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const shifted=(v:string,n:number)=>{const d=new Date(v+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
function datePeriod(q:URLSearchParams):[string,string]|null|false {
 const raw=sellerClean(q.get('dateRange'),32);if(raw===null)return false;
 const range=raw.trim().toLowerCase().replace(/\s+/g,'');if(!range)return null;
 const today=todayIST();let start=today,end=today;
 if(range==='today'){}else if(range==='yesterday'){start=end=shifted(today,-1);}
 else if(range==='last7days')start=shifted(today,-6);
 else if(range==='last30days')start=shifted(today,-29);
 else if(range==='thismonth')start=today.slice(0,7)+'-01';
 else if(range==='lastmonth'){end=shifted(today.slice(0,7)+'-01',-1);start=end.slice(0,7)+'-01';}
 else if(range==='customrange'){start=isoDay(q.get('startDate'))??'';end=isoDay(q.get('endDate'))??'';if(!start||!end)return false;}
 else if(/^[1-9]\d{0,2}$/.test(range)&&Number(range)<=365)start=shifted(today,1-Number(range));
 else return false;
 return start>end?false:[start+' 00:00:00',end+' 23:59:59'];
}
const sellerColumns=`u.user_id AS id,u.company_id,u.fname,u.lname,u.email,u.mobile,u.alternate_number,u.country_code,
 u.country,u.state,u.city,u.zipcode,u.address,u.user_company,u.website,u.products,u.status,u.is_approve,
 u.is_seller,u.is_delete,u.is_complete,u.is_trading,u.elcina_member,u.member_role,u.walkin_buyer,
 u.file_id,u.company_file_id,u.created_at,u.updated_at,u.approve_date,
 ci.organization_name,ci.organization_slug,ci.designation,ci.company_website,ci.company_email,
 ci.organization_quality_certification,ci.core_activity,ci.activity,ci.membership_plan,
 co.name AS country_name,st.name AS state_name,ct.name AS city_name,
 ui.file AS file_name,uli.file AS company_file_name`;
const sellerJoins=` FROM users u
 LEFT JOIN company_info ci ON ci.company_id=u.company_id
 LEFT JOIN countries co ON co.country_id=CAST(u.country AS UNSIGNED)
 LEFT JOIN states st ON st.state_id=CAST(u.state AS UNSIGNED)
 LEFT JOIN cities ct ON ct.city_id=CAST(u.city AS UNSIGNED)
 LEFT JOIN upload_images ui ON ui.upload_image_id=u.file_id
 LEFT JOIN upload_images uli ON uli.upload_image_id=u.company_file_id`;
const sellerEnrichJoins=` LEFT JOIN core_activities ca ON ca.core_activity_id=CAST(ci.core_activity AS UNSIGNED)
 LEFT JOIN activities ac ON ac.activity_id=CAST(ci.activity AS UNSIGNED)
 LEFT JOIN membership_plans mp ON mp.membership_plan_id=CAST(ci.membership_plan AS UNSIGNED)`;
const completeCols=`${sellerColumns},ca.name AS coreactivity_name,ac.name AS activity_name,mp.name AS membership_plan_name`;
function sellerSelect(extra = '') { return `SELECT ${completeCols}${extra ? ', ' + extra : ''} ${sellerJoins} ${sellerEnrichJoins}`; }
const categoryNames=`(SELECT GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ')
 FROM seller_categories sc JOIN categories c ON c.category_id=sc.category_id WHERE sc.user_id=u.user_id)`;
const subcategoryNames=`(SELECT GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ', ')
 FROM seller_categories sc JOIN sub_categories s ON s.sub_category_id=sc.subcategory_id WHERE sc.user_id=u.user_id)`;
const productCount=`(SELECT COUNT(*) FROM products p WHERE p.user_id=u.user_id AND p.is_delete=0)`;
function mapped(r:RowDataPacket){return {...r,full_name:`${r.fname??''} ${r.lname??''}`.trim(),getStatus:Number(r.status)===1?'Active':'Inactive',getApproved:Number(r.is_approve)===1?'Approved':'Not Approved'};}
const listing=(r:RowDataPacket)=>({...mapped(r),country_name:r.country_name??'NA',state_name:r.state_name??'NA',city_name:r.city_name??'NA',company_name:r.organization_name??null,membership_plan_name:r.membership_plan_name??'NA',coreactivity_name:r.coreactivity_name??'NA',activity_name:r.activity_name??'NA',quality_certification:r.organization_quality_certification??null,category_names:r.category_names??'NA',sub_category_names:r.sub_category_names??'NA',user_count:Number(r.user_count??0)});
const sortColumns:Record<string,string>={id:'u.user_id',fname:'u.fname',lname:'u.lname',full_name:"CONCAT_WS(' ',u.fname,u.lname)",email:'u.email',mobile:'u.mobile',country_name:'co.name',state_name:'st.name',city_name:'ct.name',zipcode:'u.zipcode',user_company:'u.user_company',website:'u.website',is_trading:'u.is_trading',elcina_member:'u.elcina_member',address:'u.address',products:'u.products',category_name:categoryNames,sub_category_name:subcategoryNames,designation:'ci.designation',coreactivity_name:'ca.name',activity_name:'ac.name',organization_name:'ci.organization_name',status:'u.status',is_approve:'u.is_approve',is_complete:'u.is_complete',is_seller:'u.is_seller',walkin_buyer:'u.walkin_buyer',created_at:'u.created_at',updated_at:'u.updated_at',approve_date:'u.approve_date'};
function allowedParams(q:URLSearchParams,keys:string[]):boolean{return [...q.keys()].every(k=>keys.includes(k)&&q.getAll(k).length===1);}
function sellerGrid(q:URLSearchParams){
 const page=pageNumber(q.get('page'),1,100000),limit=pageNumber(q.get('limit'),10,100);
 if(page===null||limit===null||(page-1)*limit>1000000)return null;
 const dir=q.get('sort')||'DESC',sortBy=q.get('sortBy')||'id';
 if(!['ASC','DESC'].includes(dir)||!Object.prototype.hasOwnProperty.call(sortColumns,sortBy))return null;
 const cond=['u.is_seller=1'];const baseBind:(number|string)[]=[];
 const todayOnly=q.get('todayOnly')==='true',inactive=q.get('getInactive')==='true',notApproved=q.get('getNotApproved')==='true',notCompleted=q.get('getNotCompleted')==='true',deleted=q.get('getDeleted')==='true';
 if(todayOnly){cond.push('u.is_delete=0','u.created_at>=?','u.created_at<=?');baseBind.push(todayIST()+' 00:00:00',todayIST()+' 23:59:59');}
 else{
  cond.push('u.is_delete=?');baseBind.push(deleted?1:0);
  if(!deleted){cond.push('u.status=?','u.member_role=1','u.is_complete=?');baseBind.push(inactive?0:1,notCompleted?0:1);if(!notCompleted){cond.push('u.is_approve=?');baseBind.push(notApproved?0:1);}else{cond.push('u.is_approve=0');}}
 }
 const filter=[...cond];const filterBind=[...baseBind];
 const eq:Record<string,string>={country:'u.country',state:'u.state',city:'u.city',core_activity:'ci.core_activity',activity:'ci.activity',nature_business:'ci.nature_business',elcina_member:'u.elcina_member'};
 for(const [key,col] of Object.entries(eq)){const v=sellerClean(q.get(key),80);if(v===null)return null;if(v){filter.push(`${col}=?`);filterBind.push(v);}}
 const s=sellerClean(q.get('search'),140);if(s===null)return null;
 if(s){const cols=["CONCAT_WS(' ',u.fname,u.lname)",'u.email','u.mobile','ci.organization_name','ci.designation','ci.company_website','ci.organization_quality_certification','ca.name','ac.name','ct.name','st.name'];filter.push('('+cols.map(x=>`${x} LIKE ? ESCAPE '!'`).join(' OR ')+')');filterBind.push(...cols.map(()=>like(s)));}
 const likeFilters:Record<string,string>={customerId:'CAST(u.user_id AS CHAR)',firstName:'u.fname',lastName:'u.lname',organizationName:'ci.organization_name',designation:'ci.designation'};
 for(const [key,col] of Object.entries(likeFilters)){const v=sellerClean(q.get(key),140);if(v===null)return null;if(v){filter.push(`${col} LIKE ? ESCAPE '!'`);filterBind.push(like(v));}}
 for(const [key,col] of [['categoryId','category_id'],['subCategoryId','subcategory_id']] as const){const v=q.get(key);if(v!==null){const parsed=sellerId(v);if(parsed===null)return null;filter.push(`EXISTS (SELECT 1 FROM seller_categories x WHERE x.user_id=u.user_id AND x.${col}=?)`);filterBind.push(parsed);}}
 const d=datePeriod(q);if(d===false)return null;if(d){filter.push((notCompleted?'u.updated_at':'u.approve_date')+'>?',(notCompleted?'u.updated_at':'u.approve_date')+'<=?');filterBind.push(...d);}
 let order=sortColumns[sortBy]+' '+dir;
 if(sortBy==='id'&&!notCompleted&&!inactive&&!notApproved&&!deleted&&!todayOnly)order='u.approve_date DESC,u.updated_at DESC';
 if(sortBy==='id'&&notCompleted)order='u.updated_at DESC';
 return {page,limit,cond:cond.join(' AND '),baseBind,filter:filter.join(' AND '),filterBind,order};
}
export async function bulk170SellerGet(req:NextRequest,which:SellerRead,rawId?:string):Promise<Response>{
 if(sellerAdmin(req)===null)return sellerError(401,'Admin session required.');
 const db=localAccountDatabase();if(!db)return sellerError(503,'Local database not configured.');
 const q=new URL(req.url).searchParams;
 try{
  if(which==='designations'){
   if(!allowedParams(q,['status']))return sellerError(400,'Invalid query.');const status=q.get('status');if(status!==null&&!/^[01]$/.test(status))return sellerError(400,'Invalid status.');
   const [rows]=await db.query<RowDataPacket[]>(`SELECT designation_id AS id,uuid,name,status,created_at,updated_at FROM designations ${status===null?'':'WHERE status=?'} ORDER BY designation_id ASC`,status===null?[]:[Number(status)]);return sellerJson(rows);
  }
  if(which==='nature_business'){
   if(!allowedParams(q,[]))return sellerError(400,'Invalid query.');const [rows]=await db.query<RowDataPacket[]>(`SELECT nature_business_id AS id,uuid,name,status,created_at,updated_at FROM nature_businesses ORDER BY nature_business_id ASC`);return sellerJson(rows);
  }
  if(which==='with-messages'){
   if(!allowedParams(q,[]))return sellerError(400,'Invalid query.');const [rows]=await db.query<RowDataPacket[]>(`SELECT user_id FROM seller_messages WHERE user_id IS NOT NULL ORDER BY seller_message_id ASC LIMIT 20000`);return sellerJson({user_ids:rows.map(r=>r.user_id)});
  }
  if(which==='count'){
   if(!allowedParams(q,[]))return sellerError(400,'Invalid query.');const today=todayIST();
   const [rows]=await db.query<RowDataPacket[]>(`SELECT
    SUM(EXISTS(SELECT 1 FROM company_info ci WHERE ci.company_id=u.company_id)) AS total,
    SUM(u.is_delete=0 AND u.created_at BETWEEN ? AND ?) AS addedToday,
    SUM(EXISTS(SELECT 1 FROM company_info ci WHERE ci.company_id=u.company_id) AND u.status=1 AND u.is_delete=0 AND u.member_role=1 AND u.is_complete=1 AND u.is_approve=1) AS statusActive,
    SUM(EXISTS(SELECT 1 FROM company_info ci WHERE ci.company_id=u.company_id) AND u.status=0 AND u.is_delete=0 AND u.member_role=1 AND u.is_complete=1) AS statusInactive,
    SUM(EXISTS(SELECT 1 FROM company_info ci WHERE ci.company_id=u.company_id) AND u.is_approve=0 AND u.is_delete=0 AND u.is_complete=1) AS notApproved,
    SUM(EXISTS(SELECT 1 FROM company_info ci WHERE ci.company_id=u.company_id) AND u.is_complete=0 AND u.is_delete=0 AND u.is_approve=0) AS notCompleted,
    SUM(u.is_delete=1) AS deleted FROM users u WHERE u.is_seller=1`,[today+' 00:00:00',today+' 23:59:59']);
   const r:RowDataPacket=rows[0]??({} as RowDataPacket);return sellerJson(Object.fromEntries(['total','addedToday','statusActive','statusInactive','notApproved','notCompleted','deleted'].map(k=>[k,Number(r[k]??0)])));
  }
  if(which==='list'){
   const filters=['is_delete','status','is_approve','is_complete'];if(!allowedParams(q,filters))return sellerError(400,'Invalid query.');
   const cond=['u.is_seller=1'];const binds:number[]=[];
   for(const k of filters){const v=q.get(k);if(v!==null){if(!/^[01]$/.test(v))return sellerError(400,'Invalid filter.');cond.push(`u.${k}=?`);binds.push(Number(v));}}
   const [rows]=await db.query<RowDataPacket[]>(`${sellerSelect(`${categoryNames} AS category_names,${subcategoryNames} AS sub_category_names,${productCount} AS user_count`)} WHERE ${cond.join(' AND ')} ORDER BY u.user_id ASC LIMIT 2000`,binds);
   return sellerJson(rows.map(listing));
  }
  if(which==='detail'){
   if(!allowedParams(q,[]))return sellerError(400,'Invalid query.');const target=sellerId(rawId);if(target===null)return sellerError(400,'Invalid seller ID.');
   const [rows]=await db.query<RowDataPacket[]>(`${sellerSelect()} WHERE u.user_id=? AND u.is_seller=1 LIMIT 1`,[target]);if(!rows.length)return sellerError(404,'Seller not found');
   const [categories]=await db.query<RowDataPacket[]>(`SELECT sc.category_id,c.name AS category_name,sc.subcategory_id,sub.name AS subcategory_name FROM seller_categories sc LEFT JOIN categories c ON c.category_id=sc.category_id LEFT JOIN sub_categories sub ON sub.sub_category_id=sc.subcategory_id WHERE sc.user_id=? ORDER BY sc.seller_category_id ASC LIMIT 2000`,[target]);
   const seller=rows[0];return sellerJson({...seller,company_file_name:seller.company_file_name??null,plan_name:seller.membership_plan_name??null,categories});
  }
  if(which==='filtered'){
   const filters=['fname','lname','email','mobile','zipcode','company_id','member_role','status','is_approve','state','city','dateRange','startDate','endDate'];
   if(!allowedParams(q,filters))return sellerError(400,'Invalid query.');
   const cond=['u.is_seller=1','u.is_delete=0'];const bind:(string|number)[]=[];
   for(const key of ['fname','lname','email','mobile','zipcode'] as const){const v=sellerClean(q.get(key),140);if(v===null)return sellerError(400,'Invalid filter.');if(v){cond.push(`u.${key} LIKE ? ESCAPE '!'`);bind.push(like(v));}}
   for(const key of ['company_id','member_role','status','is_approve','state','city'] as const){const v=sellerClean(q.get(key),60);if(v===null)return sellerError(400,'Invalid filter.');if(v){cond.push(`u.${key}=?`);bind.push(v);}}
   const d=datePeriod(q);if(d===false)return sellerError(400,'Invalid date range.');if(d){cond.push('u.created_at>=?','u.created_at<=?');bind.push(...d);}
   const [rows]=await db.query<RowDataPacket[]>(`${sellerSelect(`${categoryNames} AS category_names,${subcategoryNames} AS sub_category_names`)} WHERE ${cond.join(' AND ')} ORDER BY u.user_id DESC LIMIT 2000`,bind);
   return sellerJson(rows.map(r=>({...listing(r),status:Number(r.status)===1?'Active':'Inactive',is_approve:Number(r.is_approve)===1?'Approved':'Pending',member_role:Number(r.member_role)===1?'Admin':''})));
  }
  if(which==='server-side'){
   const keys=['page','limit','search','sortBy','sort','dateRange','startDate','endDate','country','state','city','core_activity','activity','firstName','lastName','customerId','organizationName','designation','categoryId','subCategoryId','nature_business','elcina_member','todayOnly','getInactive','getNotApproved','getNotCompleted','getDeleted'];
   if(!allowedParams(q,keys)||['todayOnly','getInactive','getNotApproved','getNotCompleted','getDeleted'].some(k=>q.has(k)&&!['true','false'].includes(q.get(k)??'')))return sellerError(400,'Invalid query.');
   const plan=sellerGrid(q);if(!plan)return sellerError(400,'Invalid pagination or filters.');
   const [[total],[filtered],[rows]] = await Promise.all([
    db.query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM users u WHERE ${plan.cond}`,plan.baseBind),
    db.query<RowDataPacket[]>(`SELECT COUNT(*) AS n ${sellerJoins} ${sellerEnrichJoins} WHERE ${plan.filter}`,plan.filterBind),
    db.query<RowDataPacket[]>(`${sellerSelect(`${categoryNames} AS category_name,${subcategoryNames} AS sub_category_name,${productCount} AS user_count`)} WHERE ${plan.filter} ORDER BY ${plan.order} LIMIT ? OFFSET ?`,[...plan.filterBind,plan.limit,(plan.page-1)*plan.limit])
   ]);
   const data=rows.map(r=>({id:r.id,company_id:r.company_id,full_name:`${r.fname??''} ${r.lname??''}`,fname:r.fname,lname:r.lname,email:r.email,mobile:r.mobile,address:r.address,zipcode:r.zipcode,organization_name:r.organization_name??null,organization_slug:r.organization_slug??null,company_email:r.company_email??null,designation:r.designation??null,company_website:r.company_website??null,organization_quality_certification:r.organization_quality_certification??null,category_name:r.category_name??'NA',sub_category_name:r.sub_category_name??'NA',coreactivity_name:r.coreactivity_name??null,activity_name:r.activity_name??null,membership_plan_name:r.membership_plan_name??null,country_name:r.country_name??null,state_name:r.state_name??null,city_name:r.city_name??null,elcina_member:r.elcina_member,user_count:Number(r.user_count??0),status:r.status,getStatus:Number(r.status)===1?'Active':'Inactive',is_approve:r.is_approve,getApproved:Number(r.is_approve)===1?'Approved':'Not Approved',is_delete:r.is_delete,created_at:r.created_at,updated_at:r.updated_at,approve_date:r.approve_date}));
   return sellerJson({data,totalRecords:Number(total[0]?.n??0),filteredRecords:Number(filtered[0]?.n??0)});
  }
  return sellerError(404,'Unknown route.');
 }catch{return sellerError(503,'Seller data unavailable.');}
}
async function sellerBody(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return null;
 const len=req.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>8192))return null;
 try{const raw=await req.text();if(raw.length>8192)return null;const body=JSON.parse(raw);return body&&typeof body==='object'&&!Array.isArray(body)?body:null;}catch{return null;}
}
export async function bulk170SellerWrite(req:NextRequest,which:SellerWrite,rawId?:string):Promise<Response>{
 const admin=sellerAdmin(req);if(admin===null)return sellerError(401,'Admin session required.');
 if(!adminFaqSameOrigin(req))return sellerError(403,'Same-origin request required.');
 if(!sellerQAEnabled())return sellerError(403,'Seller writes disabled outside isolated QA.');
 const target=which==='status'?sellerId(rawId):null;
 if(which==='status'&&target===null)return sellerError(400,'Invalid seller ID.');
 const body=await sellerBody(req);if(!body)return sellerError(400,'Invalid JSON body.');
 if(which==='status'&&(Object.keys(body).length!==1||![0,1].includes(body.status as number)))return sellerError(400,'Invalid status. Use 1 or 0.');
 if(which==='delete-selected'&&(Object.keys(body).length!==1||!Array.isArray(body.ids)||body.ids.length<1||body.ids.length>100||!body.ids.every((x:unknown)=>sellerId(String(x))!==null)))return sellerError(400,'Provide 1-100 valid seller IDs.');
 const db=localAccountDatabase();if(!db)return sellerError(503,'Local database not configured.');
 const conn=await db.getConnection().catch(()=>null);if(!conn)return sellerError(503,'QA database unavailable.');
 let active=false;
 try{
  await conn.beginTransaction();active=true;
  const [admins]=await conn.query<RowDataPacket[]>(`SELECT admin_id FROM admins WHERE admin_id=? AND status=1 LIMIT 1`,[admin]);
  if(!admins.length){await conn.rollback();active=false;return sellerError(403,'Admin account not active.');}
  if(which==='delete-selected'){
   const ids=[...new Set((body.ids as unknown[]).map(Number))];const placeholders=ids.map(()=>'?').join(',');
   const [matches]=await conn.query<RowDataPacket[]>(`SELECT user_id FROM users WHERE user_id IN (${placeholders}) AND is_seller=1 AND is_delete=0 FOR UPDATE`,ids);
   if(!matches.length){await conn.rollback();active=false;return sellerError(404,'No seller found with the given IDs.');}
   const matched=matches.map(r=>Number(r.user_id));const [result]=await conn.query<ResultSetHeader>(`UPDATE users SET is_delete=1,updated_at=NOW() WHERE is_seller=1 AND is_delete=0 AND user_id IN (${matched.map(()=>'?').join(',')})`,matched);
   await conn.commit();active=false;return sellerJson({message:`${result.affectedRows} seller marked as deleted.`});
  }
  const [found]=await conn.query<RowDataPacket[]>(`SELECT user_id FROM users WHERE user_id=? AND is_seller=1 LIMIT 1 FOR UPDATE`,[target]);
  if(!found.length){await conn.rollback();active=false;return sellerError(404,'Sellers not found');}
  await conn.query<ResultSetHeader>(`UPDATE users SET status=?,updated_at=NOW() WHERE user_id=? AND is_seller=1`,[body.status,target]);
  const [sellers]=await conn.query<RowDataPacket[]>(`SELECT user_id AS id,fname,lname,email,mobile,status,is_seller,company_id,updated_at FROM users WHERE user_id=? LIMIT 1`,[target]);
  await conn.commit();active=false;
  // Express sends activation/deactivation emails. QA does not send real email.
  return sellerJson({message:'Status updated',sellers:sellers[0],notificationDelivery:'not_sent_qa_only'});
 }catch{if(active)try{await conn.rollback();}catch{}return sellerError(503,'Seller mutation unavailable.');}
 finally{conn.release();}
}
