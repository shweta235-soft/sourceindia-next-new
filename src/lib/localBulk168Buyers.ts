/** BULK168: native Buyers Part 1 (7 GET, 4 guarded writes).
 * Original Express: legacy/sourceindia-express/routes/buyerRoutes.js.
 * Sensitive credentials are never serialized; this differs intentionally from
 * the legacy controller. Admin session required on ALL endpoints.
 * No writes against production, remote DB, or an untagged DB name.
 */
import type { NextRequest } from 'next/server';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';
import { adminSessionCookie, readAdminSession } from '@/lib/adminSession';
import { adminFaqSameOrigin } from '@/lib/localAdminFaqAuth';
import { localAccountDatabase } from '@/lib/localAccountDatabase';

type Read = 'list'|'count'|'server-side'|'filtered'|'get-buyer-sourcing-interests'|'chart'|'detail';
type Mutation = 'delete-selected'|'status'|'account_status'|'seller_status';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const error=(status:number,message:string)=>json({message},status);
const id=(v:string|undefined|null)=>v&&/^[1-9]\d{0,14}$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;
const numberParam=(v:string|null,def:number,max:number)=>v===null?def:/^[1-9]\d{0,7}$/.test(v)&&Number(v)<=max?Number(v):null;
const clean=(v:string|null,max=150)=>v===null?'':v.length<=max&&!/[\x00-\x1f]/.test(v)?v:null;
const escapedLike=(v:string)=>'%'+v.replace(/[!%_]/g,c=>'!'+c)+'%';
const day=(raw:string|null)=>{if(!raw||!/^\d{4}-\d{2}-\d{2}$/.test(raw))return null;const parsed=new Date(`${raw}T00:00:00.000Z`);return Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==raw?null:raw;};
const istToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const addDays=(s:string,n:number)=>{const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
function period(q:URLSearchParams):[string,string]|null|false {
 const range=clean(q.get('dateRange'),32)?.trim().toLowerCase().replace(/\s+/g,'');
 if(range===null)return false;
 if(!range) return null;
 const today=istToday();let start=today,end=today;
 if(range==='today'){}else if(range==='yesterday'){start=end=addDays(today,-1);}
 else if(range==='last7days')start=addDays(today,-6);
 else if(range==='last30days')start=addDays(today,-29);
 else if(range==='thismonth')start=today.slice(0,7)+'-01';
 else if(range==='lastmonth'){end=addDays(today.slice(0,7)+'-01',-1);start=end.slice(0,7)+'-01';}
 else if(range==='customrange'){start=day(q.get('startDate'))??'';end=day(q.get('endDate'))??'';if(!start||!end)return false;}
 else if(/^[1-9]\d{0,2}$/.test(range)&&Number(range)<=365)start=addDays(today,1-Number(range));
 else return false;
 if(start>end)return false;
 return [start+' 00:00:00',end+' 23:59:59'];
}
const userCols=`u.user_id AS id,u.fname,u.lname,u.email,u.mobile,u.alternate_number,u.country_code,u.company_id,
 u.country,u.state,u.city,u.zipcode,u.address,u.user_company,u.website,u.products,
 u.status,u.is_approve,u.is_seller,u.is_delete,u.is_complete,u.is_trading,u.elcina_member,u.member_role,
 u.walkin_buyer,u.file_id,u.company_file_id,u.created_at,u.updated_at,
 c.organization_name,c.organization_slug,c.user_category,c.designation,
 co.name AS country_name,st.name AS state_name,ct.name AS city_name,
 f.file AS file_name,cf.file AS company_file_name`;
const base=` FROM users u LEFT JOIN company_info c ON c.company_id=u.company_id
 LEFT JOIN countries co ON co.country_id=CAST(u.country AS UNSIGNED)
 LEFT JOIN states st ON st.state_id=CAST(u.state AS UNSIGNED)
 LEFT JOIN cities ct ON ct.city_id=CAST(u.city AS UNSIGNED)
 LEFT JOIN upload_images f ON f.upload_image_id=u.file_id
 LEFT JOIN upload_images cf ON cf.upload_image_id=u.company_file_id`;
// IMPORTANT: original UploadImage uses id mapped to upload_images.upload_image_id.
const values=(r:RowDataPacket):RowDataPacket=>({
 ...r,full_name:`${r.fname??''} ${r.lname??''}`.trim(),
 country_name:r.country_name??'NA',state_name:r.state_name??'NA',city_name:r.city_name??'NA',
 user_company:r.organization_name??r.user_company??null,company_slug:r.organization_slug??null,
 is_sourcing_interest:r.is_sourcing_interest?'yes':'no'
});
const writable=()=>{
 const host=(process.env.DB_HOST??'').trim().toLowerCase();
 const database=(process.env.DB_NAME??'').trim();
 return process.env.NODE_ENV!=='production'
 &&process.env.BULK168_BUYER_WRITES_ENABLED==='true'
 &&['localhost','127.0.0.1','::1'].includes(host)
 &&/(^|[_-])(qa|test|sandbox)([_-]|$)/i.test(database)
 &&process.env.BULK168_QA_DATA_ACK==='I_ACCEPT_QA_WRITES';
};
function admin(req:NextRequest){
 const session=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
 return session&&id(session.id)?Number(session.id):null;
}
function paramPlan(req:NextRequest,allowed:readonly string[]){
 const q=new URL(req.url).searchParams;
 if([...q.keys()].some(k=>!allowed.includes(k)||q.getAll(k).length>1))return null;
 return q;
}
const gridSort:Record<string,string>={id:'u.user_id',fname:'u.fname',lname:'u.lname',full_name:"CONCAT_WS(' ',u.fname,u.lname)",email:'u.email',mobile:'u.mobile',country_name:'co.name',state_name:'st.name',city_name:'ct.name',zipcode:'u.zipcode',user_company:'c.organization_name',website:'u.website',is_trading:'u.is_trading',elcina_member:'u.elcina_member',address:'u.address',products:'u.products',status:'u.status',is_approve:'u.is_approve',is_seller:'u.is_seller',walkin_buyer:'u.walkin_buyer',user_category:'c.user_category',created_at:'u.created_at',updated_at:'u.updated_at'};
const withSource=` EXISTS (SELECT 1 FROM buyer_sourcing_interests bs WHERE bs.user_id=u.user_id) `;
function gridPlan(q:URLSearchParams){
 const page=numberParam(q.get('page'),1,100000),limit=numberParam(q.get('limit'),10,100);
 if(page===null||limit===null||(page-1)*limit>1000000)return null;
 const sortBy=q.get('sortBy')||'id';if(!Object.prototype.hasOwnProperty.call(gridSort,sortBy))return null;
 const dir=q.get('sort')||'DESC';if(dir!=='ASC'&&dir!=='DESC')return null;
 const totalCond:string[]=['u.is_seller=0'];const filterCond:string[]=['u.is_seller=0'];const bind:(string|number)[]=[];
 const todayOnly=q.get('todayOnly')==='true';const inactive=q.get('getInactive')==='true',deleted=q.get('getDeleted')==='true',notApproved=q.get('getNotApproved')==='true';
 if(todayOnly){totalCond.push('u.is_delete=0', 'u.created_at>=?','u.created_at<=?');const t=istToday();bind.push(t+' 00:00:00',t+' 23:59:59');}
 else{
  totalCond.push('u.is_delete=?');bind.push(deleted?1:0);
  if(!inactive&&!deleted)totalCond.push('u.is_approve=1','u.status=1','u.member_role=1','u.is_complete=1');
  if(inactive)totalCond.push('u.status=0');
  if(notApproved)totalCond.push('u.is_approve=0');
 }
 filterCond.push(...totalCond.slice(1));const added:(string|number)[]=[];
 for(const key of ['country','state','city']){
  const v=clean(q.get(key),32);if(v===null)return null;if(v){filterCond.push(`u.${key}=?`);added.push(v);}
 }
 // Express combines full_name with search via the SAME OR group, not AND.
 // Construct both conditions before customerId so SQL placeholder order matches binds.
 const search=clean(q.get('search'),140),full=clean(q.get('full_name'),140);
 if(search===null||full===null)return null;
 const matchParts:string[]=[],matchBinds:string[]=[];
 if(search){const cols=["CONCAT_WS(' ',u.fname,u.lname)",'u.email','u.mobile','c.organization_name','c.user_category','co.name','st.name','ct.name'];
  matchParts.push(...cols.map(x=>`${x} LIKE ? ESCAPE '!'`));matchBinds.push(...cols.map(()=>escapedLike(search)));}
 if(full){matchParts.push("CONCAT_WS(' ',u.fname,u.lname) LIKE ? ESCAPE '!'");matchBinds.push(escapedLike(full));}
 if(matchParts.length){filterCond.push('('+matchParts.join(' OR ')+')');added.push(...matchBinds);}
 const customerId=clean(q.get('customerId'),40);if(customerId===null)return null;
 if(customerId){filterCond.push("CAST(u.user_id AS CHAR) LIKE ? ESCAPE '!'");added.push(escapedLike(customerId));}
 const range=period(q);if(range===false)return null;
 if(range){filterCond.push('u.created_at>=?','u.created_at<=?');added.push(...range);}
 const interest=q.get('sourcing_interest');if(interest!==null&&!['yes','no',''].includes(interest))return null;
 return {page,limit,dir,order:gridSort[sortBy],totalCond:totalCond.join(' AND '),totalBind:bind,filterCond:filterCond.join(' AND '),filterBind:[...bind,...added],interest};
}
export async function bulk168Read(req:NextRequest,which:Read,rawId?:string):Promise<Response>{
 if(admin(req)===null)return error(401,'Admin session required.');
 const db=localAccountDatabase();if(!db)return error(503,'Local database not configured.');
 const q=new URL(req.url).searchParams;
 try{
  if(which==='count'){
   if(!paramPlan(req,[]))return error(400,'Invalid query.');
   const today=istToday();
   const [rows]=await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS total,
   SUM(is_delete=0 AND created_at>=? AND created_at<=?) AS addedToday,
   SUM(status=1 AND is_delete=0 AND is_approve=1) AS statusActive,
   SUM(status=0 AND is_delete=0) AS statusInactive,
   SUM(is_approve=0 AND is_delete=0 AND is_complete=1 AND status=1) AS notApproved,
   SUM(is_delete=1) AS deleted FROM users WHERE is_seller=0`,[today+' 00:00:00',today+' 23:59:59']);
   const r:RowDataPacket=rows[0]??({} as RowDataPacket);return json(Object.fromEntries(['total','addedToday','statusActive','statusInactive','notApproved','deleted'].map(k=>[k,Number(r[k]??0)])));
  }
  if(which==='list'){
   if(!paramPlan(req,[]))return error(400,'Invalid query.');
   const [rows]=await db.query<RowDataPacket[]>(`SELECT ${userCols},mp.name AS membership_plan_name ${base}
     LEFT JOIN membership_plans mp ON mp.membership_plan_id=CAST(c.membership_plan AS UNSIGNED)
     WHERE u.is_seller=0 ORDER BY u.user_id ASC LIMIT 2000`);
   // Legacy includes password, real_password and remember_token. Never expose them.
   return json(rows.map(r=>({...values(r),getStatus:Number(r.status)===1?'Active':'Inactive',getApproved:Number(r.is_approve)===1?'Approved':'Not Approved',company_name:r.organization_name??null,membership_plan_name:r.membership_plan_name??'NA'})));
  }
  if(which==='detail'){
   const requested=id(rawId);if(requested===null)return error(400,'Invalid buyer ID.');
   if(!paramPlan(req,[]))return error(400,'Invalid query.');
   const [rows]=await db.query<RowDataPacket[]>(`SELECT ${userCols},c.core_activity,c.activity,c.membership_plan,
    ca.name AS coreactivity_name,a.name AS activity_name,mp.name AS plan_name ${base}
    LEFT JOIN core_activities ca ON ca.core_activity_id=CAST(c.core_activity AS UNSIGNED)
    LEFT JOIN activities a ON a.activity_id=CAST(c.activity AS UNSIGNED)
    LEFT JOIN membership_plans mp ON mp.membership_plan_id=CAST(c.membership_plan AS UNSIGNED)
    WHERE u.user_id=? LIMIT 1`,[requested]);
   if(!rows.length)return error(404,'Buyer not found');
   const r=rows[0];return json({...values(r),file_name:r.file_name??null,company_file_name:r.company_file_name??null,coreactivity_name:r.coreactivity_name??null,activity_name:r.activity_name??null,plan_name:r.plan_name??null});
  }
  if(which==='server-side'){
   const allowed=['page','limit','search','sortBy','sort','dateRange','startDate','endDate','country','state','city','full_name','customerId','sourcing_interest','todayOnly','getInactive','getDeleted','getNotApproved'];
   if(!paramPlan(req,allowed))return error(400,'Invalid query.');
   const plan=gridPlan(q);if(!plan)return error(400,'Invalid grid query.');
   const [totalRow]=await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM users u WHERE ${plan.totalCond}`,plan.totalBind);
   const [filteredRow]=await db.query<RowDataPacket[]>(`SELECT COUNT(DISTINCT u.user_id) AS n ${base} WHERE ${plan.filterCond}`,plan.filterBind);
   const [rows]=await db.query<RowDataPacket[]>(`SELECT ${userCols}, ${withSource} AS is_sourcing_interest ${base}
     WHERE ${plan.filterCond} ORDER BY ${plan.order} ${plan.dir},u.user_id DESC LIMIT ? OFFSET ?`,[...plan.filterBind,plan.limit,(plan.page-1)*plan.limit]);
   let data=rows.map(values).map(r=>({
    id:r.id,full_name:r.full_name,email:r.email,file_id:r.file_id,file_name:r.file_name,company_file_id:r.company_file_id,
    company_file_name:r.company_file_name,user_category:r.user_category,mobile:r.mobile,country:r.country,state:r.state,city:r.city,
    country_name:r.country_name,state_name:r.state_name,city_name:r.city_name,zipcode:r.zipcode,user_company:r.user_company,
    company_slug:r.company_slug,website:r.website,is_trading:r.is_trading,elcina_member:r.elcina_member,address:r.address,
    products:r.products,status:r.status,is_approve:r.is_approve,is_seller:r.is_seller,is_delete:r.is_delete,
    walkin_buyer:r.walkin_buyer,created_at:r.created_at,updated_at:r.updated_at,is_sourcing_interest:r.is_sourcing_interest
   }));
   // Original source filters this AFTER pagination. Preserve that quirk.
   if(plan.interest)data=data.filter(x=>x.is_sourcing_interest===plan.interest);
   return json({data,totalRecords:Number(totalRow[0]?.n??0),filteredRecords:Number(filteredRow[0]?.n??0)});
  }
  if(which==='filtered'){
   const allowed=['fname','lname','email','mobile','zipcode','company_id','member_role','status','is_approve','state','city','dateRange','startDate','endDate'];
   if(!paramPlan(req,allowed))return error(400,'Invalid query.');
   const conditions=['u.is_seller=0','u.is_delete=0'];const binds:(string|number)[]=[];
   for(const col of ['fname','lname','email','mobile','zipcode'] as const){const v=clean(q.get(col),120);if(v===null)return error(400,'Invalid filter.');if(v){conditions.push(`u.${col} LIKE ? ESCAPE '!'`);binds.push(escapedLike(v));}}
   for(const col of ['company_id','member_role','status','is_approve','state','city'] as const){const v=clean(q.get(col),32);if(v===null)return error(400,'Invalid filter.');if(v){conditions.push(`u.${col}=?`);binds.push(v);}}
   const p=period(q);if(p===false)return error(400,'Invalid dates.');if(p){conditions.push('u.created_at>=?','u.created_at<=?');binds.push(...p);}
   const [rows]=await db.query<RowDataPacket[]>(`SELECT ${userCols},ca.name AS coreactivity_name,a.name AS activity_name ${base}
    LEFT JOIN core_activities ca ON ca.core_activity_id=CAST(c.core_activity AS UNSIGNED)
    LEFT JOIN activities a ON a.activity_id=CAST(c.activity AS UNSIGNED)
    WHERE ${conditions.join(' AND ')} ORDER BY u.user_id ASC LIMIT 25001`,binds);
   if(rows.length>25000)return error(413,'Buyer filtered result exceeds safe limit (25000). Refine filters.');
   return json(rows.map(r=>({id:r.id,full_name:`${r.fname??''} ${r.lname??''}`.trim(),fname:r.fname,lname:r.lname,
    email:r.email,mobile:r.mobile,address:r.address,zipcode:r.zipcode,country_name:r.country_name??'NA',state_name:r.state_name??'NA',city_name:r.city_name??'NA',
    organization_name:r.organization_name??null,designation:r.designation??null,coreactivity_name:r.coreactivity_name??'NA',activity_name:r.activity_name??'NA',
    status:Number(r.status)===1?'Active':'Inactive',is_approve:Number(r.is_approve)===1?'Approved':'Pending',member_role:Number(r.member_role)===1?'Admin':'',created_at:r.created_at})));
  }
  if(which==='get-buyer-sourcing-interests'){
   if(!paramPlan(req,['user_id']))return error(400,'Invalid query.');
   const user=id(q.get('user_id'));if(user===null)return json({error:'user_id is required'},400);
   const [rows]=await db.query<RowDataPacket[]>(`SELECT b.item_category_id,b.item_subcategory_id,c.name AS category_name,s.name AS subcategory_name
    FROM buyer_sourcing_interests b LEFT JOIN item_category c ON c.item_category_id=b.item_category_id
    LEFT JOIN item_subcategory s ON s.item_subcategory_id=b.item_subcategory_id
    WHERE b.user_id=? ORDER BY b.item_category_id,b.item_subcategory_id LIMIT 25001`,[user]);
   if(rows.length>25000)return error(413,'Buyer sourcing interests exceed safe limit (25000).');
   if(!rows.length)return json({data:[],message:'No sourcing interests found for this user.'});
   const grouped=new Map<number,{category_id:number,category_name:string,subcategories:{id:number,name:string}[]}>();
   for(const r of rows){const cat=Number(r.item_category_id),sub=Number(r.item_subcategory_id);if(!grouped.has(cat))grouped.set(cat,{category_id:cat,category_name:r.category_name??'',subcategories:[]});
    const entry=grouped.get(cat)!;if(!entry.subcategories.some(x=>x.id===sub))entry.subcategories.push({id:sub,name:r.subcategory_name??''});}
   return json({data:[...grouped.values()]});
  }
  if(which==='chart'){
   // BULK233_AUTO_BUYER_CHART_COMPAT: align the chart query contract with Seller ALLACTIVE.
    if(!paramPlan(req,['startDate','endDate','type']))return error(400,'Invalid query.');
    const chartType=q.get('type');if(chartType!==null&&chartType!=='ALLACTIVE')return error(400,'Invalid chart type.');
   const [earliest]=await db.query<RowDataPacket[]>(`SELECT DATE_FORMAT(MIN(created_at),'%Y-%m-%d') AS first FROM users WHERE is_seller=0`);
   let today=istToday(),start=q.get('startDate')?day(q.get('startDate')):(earliest[0]?.first??addDays(today,-365));
   const end=q.get('endDate')?day(q.get('endDate')):today;
   // BULK233_BUYER_DEFAULT_DATE_AST: bound only implicit history; preserve explicit dates.
    if(!q.has('startDate') && start && end){const minStart=addDays(end,-365);if(start<minStart)start=minStart;}
    if(!start||!end||start>end||(new Date(end+'T00:00:00Z').getTime()-new Date(start+'T00:00:00Z').getTime())/86400000>3660)return error(400,'Invalid chart date range (max 10 years).');
   const [rows]=await db.query<RowDataPacket[]>(`SELECT DATE_FORMAT(created_at,'%Y-%m-%d') AS date,
    SUM(status=1 AND is_delete=0 AND is_approve=1) AS Active,
    SUM(status=0 AND is_delete=0) AS Inactive,
    SUM(is_approve=0 AND is_delete=0 AND status=1) AS NotApproved,
    SUM(is_delete=1) AS Deleted FROM users WHERE is_seller=0
    AND created_at>=? AND created_at<=? GROUP BY DATE(created_at) ORDER BY DATE(created_at) ASC`,[start+' 00:00:00',end+' 23:59:59']);
   const m=new Map(rows.map(r=>[String(r.date),r]));const result=[] as Record<string,string|number>[];
   for(let d=start;d<=end;d=addDays(d,1)){
    const r:RowDataPacket=m.get(d)??({} as RowDataPacket);const Active=Number(r.Active??0),Inactive=Number(r.Inactive??0),NotApproved=Number(r.NotApproved??0),Deleted=Number(r.Deleted??0);
    result.push({date:d,Active,Inactive,NotApproved,Deleted,Total:Active+Inactive+NotApproved+Deleted});
   }
   return json(chartType==='ALLACTIVE'?result.map(x=>({date:x.date,value:x.Total,volume:x.Total})):result);
  }
  return error(404,'No matching route.');
 }catch{ return error(503,'Buyer data unavailable.'); }
}

const writeMap:Record<Exclude<Mutation,'delete-selected'>,{col:'status'|'is_approve'|'is_seller',message:string}>={
 status:{col:'status',message:'Status updated'},account_status:{col:'is_approve',message:'Account status updated'},seller_status:{col:'is_seller',message:'Seller status updated'}
};
async function parseJson(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')??''))return null;
 const len=req.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>8192))return null;
 try{const text=await req.text();if(text.length>8192)return null;const value=JSON.parse(text);return value&&typeof value==='object'&&!Array.isArray(value)?value:null;}catch{return null;}
}
export async function bulk168Write(req:NextRequest,which:Mutation,rawId?:string):Promise<Response>{
 const adminId=admin(req);if(adminId===null)return error(401,'Admin session required.');
 if(!adminFaqSameOrigin(req))return error(403,'Same-origin request required.');
 if(!writable())return error(403,'Buyer writes require explicitly authorized isolated QA database.');
 const buyer=which==='delete-selected'?null:id(rawId);if(which!=='delete-selected'&&buyer===null)return error(400,'Invalid buyer ID.');
 const body=await parseJson(req);if(!body)return error(400,'Invalid JSON request.');
 let status:0|1|undefined;
 if(which!=='delete-selected'){
  const col=writeMap[which].col;
  if(Object.keys(body).length!==1 || (body[col]!==0&&body[col]!==1))return error(400,'Expected a single status flag (0 or 1).');
  status=body[col] as 0|1;
 }else if(Object.keys(body).length!==1||!Array.isArray(body.ids)||body.ids.length<1||body.ids.length>100||!body.ids.every((x:unknown)=>id(String(x))!==null)){
  return error(400,'Please provide 1–100 valid buyer IDs.');
 }
 const db=localAccountDatabase();if(!db)return error(503,'Local database not configured.');
 const conn=await db.getConnection().catch(()=>null);if(!conn)return error(503,'QA database unavailable.');
 try{
  await conn.beginTransaction();
  const [admins]=await conn.query<RowDataPacket[]>(`SELECT admin_id FROM admins WHERE admin_id=? AND status=1 LIMIT 1`,[adminId]);
  if(!admins.length){await conn.rollback();return error(403,'Admin account not active.');}
  if(which==='delete-selected'){
   const ids=[...new Set((body.ids as unknown[]).map(x=>Number(x)))];
   const placeholders=ids.map(()=>'?').join(',');
   const [matches]=await conn.query<RowDataPacket[]>(`SELECT user_id FROM users WHERE user_id IN (${placeholders}) AND is_seller=0 AND is_delete=0 FOR UPDATE`,ids);
   if(!matches.length){await conn.rollback();return error(404,'No buyer found with the given IDs.');}
   const safeIds=matches.map(x=>Number(x.user_id));
   const [out]=await conn.query<ResultSetHeader>(`UPDATE users SET is_delete=1,updated_at=NOW() WHERE is_seller=0 AND is_delete=0 AND user_id IN (${safeIds.map(()=>'?').join(',')})`,safeIds);
   await conn.commit();return json({message:`${out.affectedRows} buyer marked as deleted.`});
  }
  const [found]=await conn.query<RowDataPacket[]>(`SELECT user_id FROM users WHERE user_id=? AND is_seller=0 LIMIT 1 FOR UPDATE`,[buyer]);
  if(!found.length){await conn.rollback();return error(404,'Buyer not found');}
  const spec=writeMap[which as Exclude<Mutation,'delete-selected'>];
  await conn.query<ResultSetHeader>(`UPDATE users SET ${spec.col}=?,updated_at=NOW() WHERE user_id=? AND is_seller=0`,[status,buyer]);
  const [buyers]=await conn.query<RowDataPacket[]>(`SELECT user_id AS id,fname,lname,email,mobile,status,is_approve,is_seller,is_delete,company_id,updated_at FROM users WHERE user_id=? LIMIT 1`,[buyer]);
  await conn.commit();
  // Notification emails from the Express status/approval handlers are NOT sent.
  // This is explicit; email parity requires a separate verified delivery workflow.
  return json({message:spec.message,buyers:buyers[0],notificationDelivery:'not_sent_qa_only'});
 }catch{try{await conn.rollback();}catch{}return error(503,'Buyer mutation unavailable.');}
 finally{conn.release();}
}
