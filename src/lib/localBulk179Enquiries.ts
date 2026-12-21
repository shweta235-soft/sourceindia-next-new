/** BULK179: 7 original-shape enquiries GET endpoints (Express enquiresRoutes.js).
 * Read-only native MySQL, all supplied values bound, stable SQL sort allowlists.
 */
import 'server-only';
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';

type Action='count'|'lead-count'|'user-count'|'list'|'grid'|'filtered'|'by-user';
type Raw=RowDataPacket;
type Arg=number|string|null;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const identity=(v:unknown):number|null=>typeof v==='string'&&/^[1-9]\d{0,14}$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;
const bounded=(s:string|null,d:number,max:number):number|null=>s===null?d:(/^[1-9]\d{0,6}$/.test(s)&&Number(s)<=max?Number(s):null);
function plain(row:Raw):Record<string,any>{const out:Record<string,any>={};for(const [k,v] of Object.entries(row)){if(k!=='constructor')out[k]=v;}return out;}
async function query<T extends RowDataPacket=Raw>(sql:string,values:Arg[]=[]):Promise<T[]>{const db=localAccountDatabase();if(!db)throw new Error('LOCAL_DB_NOT_CONFIGURED');const [rows]=await db.execute<T[]>(sql,values);return rows;}
async function scalar(sql:string,values:Arg[]=[]){const rs=await query(sql,values);return Number(rs[0]?.total??0);}
function like(v:string){return '%'+v.replace(/[\\%_]/g,'\\$&')+'%';}
const eFields=`e.enquiry_id AS id,e.uuid,e.enquiry_number,e.type,e.company_id,e.user_id,e.buyer_company_id,e.quantity,e.description,e.category,e.sub_category,e.category_name,e.sub_category_name,e.status,e.is_delete,e.name,e.email,e.phone,e.company,e.is_approve,e.created_at,e.updated_at`;
const usersJoin=` LEFT JOIN users fu ON fu.user_id=e.user_id LEFT JOIN company_info fc ON fc.company_id=fu.company_id LEFT JOIN users tu ON tu.user_id=e.company_id LEFT JOIN company_info tc ON tc.company_id=tu.company_id`;
const userCols=`,fu.user_id AS f_id,fu.fname AS f_fname,fu.lname AS f_lname,fu.email AS f_email,fu.mobile AS f_mobile,fu.company_id AS f_company_id,fu.is_seller AS f_is_seller,fc.organization_name AS f_organization_name,fc.organization_slug AS f_organization_slug,tu.user_id AS t_id,tu.fname AS t_fname,tu.lname AS t_lname,tu.email AS t_email,tu.mobile AS t_mobile,tu.company_id AS t_company_id,tu.is_seller AS t_is_seller,tc.organization_name AS t_organization_name,tc.organization_slug AS t_organization_slug`;
function names(r:Raw,prefix:'f'|'t'){return r[`${prefix}_id`]===null?null:String(r[`${prefix}_fname`]??'')+' '+String(r[`${prefix}_lname`]??'');}
function enrich(r:Raw,kind:'list'|'grid'|'by-user'){
 const x=plain(r);for(const key of Object.keys(x))if(/^[ft]_(?:id|fname|lname|email|mobile|company_id|is_seller|organization_name|organization_slug)$/.test(key))delete x[key];
 const f=names(r,'f'),t=names(r,'t');
 if(kind==='list'){
  return {...x,getStatus:Number(r.status)===1?'Active':'Inactive',from_full_name:f,from_fname:r.f_fname??null,from_lname:r.f_lname??null,from_email:r.f_email??null,from_mobile:r.f_mobile??null,from_organization_name:r.f_organization_name??null,from_user_type:r.f_is_seller??null,to_full_name:t,to_fname:r.t_fname??null,to_lname:r.t_lname??null,to_email:r.t_email??null,to_mobile:r.t_mobile??null,to_company_id:r.t_company_id??null,to_organization_name:r.t_organization_name??null,to_user_type:r.t_is_seller??null};
 }
 const base={id:r.id,user_id:r.user_id,enquiry_number:r.enquiry_number,quantity:r.quantity,category_name:r.seller_category_names??'',sub_category_name:r.seller_subcategory_names??'',is_delete:r.is_delete,created_at:r.created_at,updated_at:r.updated_at,is_approve:r.is_approve,from_full_name:f,from_email:r.f_email??null,product_name:r.enquiry_product??null,product_slug:r.product_slug??null};
 if(kind==='grid')return {...base,enquiry_product:r.enquiry_product??null,to_organization_name:r.t_organization_name??null,to_organization_slug:r.t_organization_slug??null,from_mobile:r.f_mobile??null,from_organization_name:r.f_organization_name??null,from_organization_slug:r.f_organization_slug??null,from_user_type:r.f_is_seller??null,to_full_name:t,to_email:r.t_email??null,to_mobile:r.t_mobile??null,to_company_id:r.t_company_id??null,to_user_type:r.t_is_seller??null};
 const from=r.f_id===null?null:{id:r.f_id,fname:r.f_fname,lname:r.f_lname,email:r.f_email,full_name:f,company_info:r.f_organization_name===null?null:{id:r.f_company_id,organization_name:r.f_organization_name,organization_slug:r.f_organization_slug}};
 const to=r.t_id===null?null:{id:r.t_id,fname:r.t_fname,lname:r.t_lname,email:r.t_email,full_name:t,company_info:r.t_organization_name===null?null:{id:r.t_company_id,organization_name:r.t_organization_name,organization_slug:r.t_organization_slug}};
 const eu=r.eu_id===null?[]:[{id:r.eu_id,uuid:r.eu_uuid,company_id:r.eu_company_id,product_id:r.eu_product_id,enquiry_id:r.id,product_name:r.enquiry_product,enquiry_status:r.eu_status,is_delete:r.eu_deleted,Products:r.product_id===null?null:{id:r.product_id,title:r.product_title,slug:r.product_slug}}];
 return {...x,from_user:from,to_user:to,enquiry_users:eu,category_name:r.seller_category_names??'',sub_category_name:r.seller_subcategory_names??''};
}
const productJoin=` LEFT JOIN enquiry_users eu ON eu.enquiry_user_id=(SELECT MIN(e2.enquiry_user_id) FROM enquiry_users e2 WHERE e2.enquiry_id=e.enquiry_id) LEFT JOIN products pr ON pr.product_id=eu.product_id`;
const productCols=`,eu.enquiry_user_id AS eu_id,eu.uuid AS eu_uuid,eu.company_id AS eu_company_id,eu.product_id AS eu_product_id,eu.product_name AS enquiry_product,eu.enquiry_status AS eu_status,eu.is_delete AS eu_deleted,pr.product_id AS product_id,pr.title AS product_title,pr.slug AS product_slug`;
// getCategoryNames(user) in legacy resolves seller_categories via the company's seller account.
const sellerCats=`(SELECT GROUP_CONCAT(DISTINCT cat.name ORDER BY cat.name SEPARATOR ', ') FROM users su JOIN seller_categories sc ON sc.user_id=su.user_id JOIN categories cat ON cat.category_id=sc.category_id WHERE su.company_id=e.company_id) AS seller_category_names,(SELECT GROUP_CONCAT(DISTINCT sub.name ORDER BY sub.name SEPARATOR ', ') FROM users su JOIN seller_categories sc ON sc.user_id=su.user_id JOIN sub_categories sub ON sub.sub_category_id=sc.subcategory_id WHERE su.company_id=e.company_id) AS seller_subcategory_names`;
function dateRange(sp:URLSearchParams):{sql:string,params:Arg[]}|null{
 const raw=(sp.get('dateRange')??'').toLowerCase().replace(/\s+/g,'');if(!raw)return null;
 const now=new Date(),start=new Date(now),end=new Date(now);
 const atStart=(d:Date)=>{d.setHours(0,0,0,0);};const atEnd=(d:Date)=>{d.setHours(23,59,59,999);};
 if(raw==='today'){atStart(start);}
 else if(raw==='yesterday'){start.setDate(start.getDate()-1);atStart(start);end.setDate(end.getDate()-1);atEnd(end);}
 else if(raw==='last7days'||raw==='last30days'||/^\d{1,4}$/.test(raw)){const days=raw==='last7days'?7:raw==='last30days'?30:Number(raw);if(days<1||days>3650)return null;start.setDate(start.getDate()-(days-1));atStart(start);}
 else if(raw==='thismonth'){start.setDate(1);atStart(start);}
 else if(raw==='lastmonth'){start.setMonth(start.getMonth()-1,1);atStart(start);end.setDate(0);atEnd(end);}
 else if(raw==='customrange'){
  const a=sp.get('startDate'),b=sp.get('endDate');if(!a||!b||!/^\d{4}-\d\d-\d\d$/.test(a)||!/^\d{4}-\d\d-\d\d$/.test(b))return null;
  const aa=new Date(a+'T00:00:00'),bb=new Date(b+'T23:59:59');if(!Number.isFinite(aa.getTime())||!Number.isFinite(bb.getTime())||aa>bb)return null;
  return {sql:'e.created_at BETWEEN ? AND ?',params:[formatSqlDate(aa),formatSqlDate(bb)]};
 }else return null;
 return {sql:'e.created_at BETWEEN ? AND ?',params:[formatSqlDate(start),formatSqlDate(end)]};
}
function formatSqlDate(d:Date){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')+':'+String(d.getSeconds()).padStart(2,'0');}
function pagination(sp:URLSearchParams){const page=bounded(sp.get('page'),1,1000000),limit=bounded(sp.get('limit'),10,100);return page===null||limit===null?null:{page,limit,offset:(page-1)*limit};}
function where(filters:string[],params:Arg[]){return {sql:filters.length?' WHERE '+filters.join(' AND '):'',params};}
function searchParams(sp:URLSearchParams,filtered=false){
 const filters:string[]=[],params:Arg[]=[];
 if(filtered){filters.push('e.is_delete=0');for(const key of ['enquiry_number','category_name','sub_category_name'] as const){const v=sp.get(key);if(v){filters.push(`e.${key} LIKE ?`);params.push(like(v.slice(0,150)));}}
  const company=sp.get('company_id');if(company){const n=identity(company);if(n===null)throw new Error('BAD_FILTER');filters.push('e.company_id=?');params.push(n);}
 }else{
  const toggles:[string,string,number][]=[['getPublic','e.user_id IS NULL',0],['getApprove','e.is_approve',1],['getNotApprove','e.is_approve',0],['getDeleted','e.is_delete',1]];
  const byUser=sp.get('user_id');if(byUser){const n=identity(byUser);if(n===null)throw new Error('BAD_FILTER');filters.push('e.user_id=?','e.is_delete=0');params.push(n);}
  for(const [name,col,val] of toggles)if(sp.get(name)==='true'){if(name==='getPublic'){filters.push(col,'e.is_delete=0');}else{filters.push(`${col}=?`);params.push(val);if(name!=='getDeleted')filters.push('e.is_delete=0');}}
  const search=(sp.get('search')??'').trim().slice(0,150);
  if(search){const bits=[`e.enquiry_number`,`CAST(e.quantity AS CHAR)`,`e.category_name`,`CONCAT_WS(' ',fu.fname,fu.lname)`,`fu.email`,`fu.mobile`,`fc.organization_name`,`CONCAT_WS(' ',tu.fname,tu.lname)`,`tu.email`,`tu.mobile`,`tc.organization_name`];filters.push('('+bits.map(v=>v+' LIKE ?').join(' OR ')+')');params.push(...bits.map(()=>like(search)));}
  for(const [name,col] of [['enquiry_no','e.enquiry_number'],['category','e.category_name'],['sub_category','e.sub_category_name']] as const){const v=sp.get(name);if(v){filters.push(col+' LIKE ?');params.push(like(v.slice(0,150)));}}
 }
 const date=dateRange(sp);if(sp.get('dateRange')&&!date)throw new Error('BAD_DATE');if(date){filters.push(date.sql);params.push(...date.params);}
 return where(filters,params);
}
async function counts(){
 const rs=await query(`SELECT
 SUM(is_delete=0) AS total,COUNT(*) AS \`all\`,
 SUM(status=1) AS status1,SUM(status=2) AS status2,SUM(status=0) AS status0,
 SUM(user_id IS NULL AND is_delete=0) AS getPublic,
 SUM(is_approve=1 AND is_delete=0) AS getApprove,
 SUM(is_approve=0 AND is_delete=0) AS getNotApprove
 FROM enquiries`);
 const v=rs[0]??{};return reply(Object.fromEntries(['total','all','status1','status2','status0','getPublic','getApprove','getNotApprove'].map(k=>[k,Number(v[k]??0)])));
}
async function leadCount(req:NextRequest){
 const sp=new URL(req.url).searchParams;
 const companyId=identity(sp.get('companyId'));if(sp.get('companyId')===null)return reply({error:'Missing companyId parameter'},400);if(companyId===null)return reply({error:'Invalid companyId'},400);
 const userId=sp.get('userId')===null?null:identity(sp.get('userId'));
 const enquiryId=sp.get('enquiryId')===null?null:identity(sp.get('enquiryId'));
 if(sp.get('userId')!==null&&userId===null||sp.get('enquiryId')!==null&&enquiryId===null)return reply({error:'Invalid userId or enquiryId'},400);
 const [user]=await query('SELECT user_id AS id FROM users WHERE company_id=? LIMIT 1',[companyId]);
 // Legacy getLeadsCount needs the seller user associated with companyId.
 if(!user)return reply({error:'No user found for companyId'},404);
 const userKey=Number(user.id);
 const val=async(table:'enquiries'|'enquiry_users',pieces:string[],bind:Arg[])=>scalar(`SELECT COUNT(*) AS total FROM ${table} WHERE ${pieces.join(' AND ')}`,bind);
 const awardWhere=['is_delete=0'],awardArgs:Arg[]=[];
 if(enquiryId!==null){awardWhere.push('enquiry_id=?');awardArgs.push(enquiryId);}
 const [total,open,closed,enquirytotal,enquiryopen,enquiryclosed,enquiryFloated,enquirySeen,awerded,acceptCount,shortlisted,totalApproved,openApproved,closedApproved]=await Promise.all([
  val('enquiries',['is_delete=0','user_id <=> ?'],[userId]),
  val('enquiries',['is_delete=0','status=1','user_id <=> ?'],[userId]),
  val('enquiries',['is_delete=0','status=0','user_id <=> ?'],[userId]),
  val('enquiries',['is_delete=0','user_id=?'],[userKey]),
  val('enquiries',['is_delete=0','status=1','user_id=?'],[userKey]),
  val('enquiries',['is_delete=0','status=0','user_id=?'],[userKey]),
  val('enquiries',['1=1'],[]),
  val('enquiry_users',['enquiry_status=1'],[]),
  val('enquiry_users',awardWhere,awardArgs),
  val('enquiry_users',[...awardWhere,'enquiry_status=1'],awardArgs),
  val('enquiry_users',awardWhere,awardArgs),
  val('enquiries',['is_delete=0','is_approve=1','company_id <=> ?'],[userId]),
  val('enquiries',['is_delete=0','is_approve=1','status=1','company_id <=> ?'],[userId]),
  val('enquiries',['is_delete=0','is_approve=1','status=0','company_id <=> ?'],[userId]),
 ]);
 return reply({total,open,closed,enquirytotal,enquiryopen,enquiryclosed,enquiryFloated,enquirySeen,awerded,acceptCount,shortlisted,totalApproved,openApproved,closedApproved});
}
async function allList(){const rows=await query(`SELECT ${eFields}${userCols} FROM enquiries e ${usersJoin} ORDER BY e.enquiry_id ASC`);return reply(rows.map(x=>enrich(x,'list')));}
async function filtered(req:NextRequest){
 const sp=new URL(req.url).searchParams;const w=searchParams(sp,true);
 const rows=await query(`SELECT ${eFields},tc.organization_name AS filtered_company_name FROM enquiries e LEFT JOIN users tu ON tu.user_id=e.company_id LEFT JOIN company_info tc ON tc.company_id=tu.company_id ${w.sql} ORDER BY e.enquiry_id ASC`,w.params);
 return reply(rows.map(r=>({id:r.id,enquiry_number:r.enquiry_number,category_name:r.category_name,sub_category_name:r.sub_category_name,company_name:r.filtered_company_name??'NA',created_at:r.created_at})));
}
const sortable:Record<string,string>={id:'e.enquiry_id',enquiry_number:'e.enquiry_number',created_at:'e.created_at',updated_at:'e.updated_at',name:'e.name',email:'e.email',phone:'e.phone',category_name:'e.category_name',sub_category_name:'e.sub_category_name',company:'e.company',quantity:'e.quantity',is_approve:'e.is_approve',from_full_name:"CONCAT_WS(' ',fu.fname,fu.lname)",from_organization_name:'fc.organization_name',to_organization_name:'tc.organization_name',enquiry_product:'eu.product_name'};
async function grid(req:NextRequest){
 const sp=new URL(req.url).searchParams,page=pagination(sp);if(!page)return reply({error:'Invalid pagination'},400);
 const baseFilters:string[]=[],baseParams:Arg[]=[];
 const u=sp.get('user_id');if(u){const n=identity(u);if(n===null)return reply({error:'Invalid user_id'},400);baseFilters.push('e.user_id=?','e.is_delete=0');baseParams.push(n);}
 if(sp.get('getPublic')==='true'){baseFilters.push('e.user_id IS NULL','e.is_delete=0');}
 if(sp.get('getApprove')==='true'){baseFilters.push('e.is_approve=1','e.is_delete=0');}
 if(sp.get('getNotApprove')==='true'){baseFilters.push('e.is_approve=0','e.is_delete=0');}
 if(sp.get('getDeleted')==='true'){baseFilters.push('e.is_delete=1');}
 const base=where(baseFilters,baseParams);
 const w=searchParams(sp);const dir=sp.get('sort')==='ASC'?'ASC':sp.get('sort')==='DESC'?'DESC':'ASC';
 const sortBy=sp.get('sortBy')??'id';const order=sortable[sortBy]??'e.enquiry_id';
 const totalRecords=await scalar(`SELECT COUNT(*) AS total FROM enquiries e${base.sql}`,base.params);
 const filteredRecords=await scalar(`SELECT COUNT(DISTINCT e.enquiry_id) AS total FROM enquiries e${usersJoin}${w.sql}`,w.params);
 const rows=await query(`SELECT ${eFields}${userCols}${productCols},${sellerCats} FROM enquiries e${usersJoin}${productJoin}${w.sql} ORDER BY ${order} ${dir},e.enquiry_id DESC LIMIT ? OFFSET ?`,[...w.params,page.limit,page.offset]);
 const view=sp.get('viewType')??'dashboard';
 return reply({data:rows.map(r=>{
  const mapped=enrich(r,'grid');
  if(view==='dashboard'||view==='leads')return mapped;
  const x=plain(mapped as unknown as Raw);for(const k of ['enquiry_product','to_organization_name','to_organization_slug','from_mobile','from_organization_name','from_organization_slug','from_user_type','to_full_name','to_email','to_mobile','to_company_id','to_user_type'])delete x[k];return x;
 }),totalRecords,filteredRecords});
}
async function byUser(req:NextRequest){
 const sp=new URL(req.url).searchParams,uidRaw=sp.get('user_id');if(!uidRaw)return reply({error:'user_id is required'},400);
 const uid=identity(uidRaw);if(uid===null)return reply({error:'Invalid user_id'},400);
 const page=pagination(sp);if(!page)return reply({error:'Invalid pagination'},400);
 // Express accepted any truthy isAdmin parameter. For security an admin override must be authenticated.
 const adminRequested=sp.get('isAdmin')==='true';
 if(adminRequested&&!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return reply({error:'Admin authentication required for isAdmin override'},401);
 const [user]=await query('SELECT user_id,company_id FROM users WHERE user_id=? LIMIT 1',[uid]);
 if(!user)return reply({error:'User not found'},404);
 const filters=['e.is_delete=0'],args:Arg[]=[];
 if(!adminRequested){filters.push('e.is_approve=1');if(sp.get('type')==='lead'){filters.push('e.company_id=?');args.push(uid);}else{filters.push('e.user_id=?');args.push(uid);}}
 const search=sp.get('search')?.trim().slice(0,150);
 if(search){filters.push("(e.enquiry_number LIKE ? OR e.category_name LIKE ? OR CONCAT_WS(' ',fu.fname,fu.lname) LIKE ?)");args.push(...Array.from({length:3},()=>like(search)));}
 const w=where(filters,args),dir=sp.get('sort')?.toUpperCase()==='ASC'?'ASC':'DESC';
 const sortKey=sp.get('sortBy')||'id';const order=sortKey==='id'?'e.created_at':sortable[sortKey]??'e.enquiry_id';
 const isAll=sp.get('all')==='true';
 const total=await scalar(`SELECT COUNT(DISTINCT e.enquiry_id) AS total FROM enquiries e INNER JOIN enquiry_users eu2 ON eu2.enquiry_id=e.enquiry_id${usersJoin}${w.sql}`,w.params);
 const limit=isAll?'':` LIMIT ? OFFSET ?`;
 const rowParams=isAll?w.params:[...w.params,page.limit,page.offset];
 // Original "enquiry_users" include is required (INNER JOIN); each enquiry returned once with its first associated product.
 const rows=await query(`SELECT ${eFields}${userCols}${productCols},${sellerCats} FROM enquiries e INNER JOIN enquiry_users eu0 ON eu0.enquiry_user_id=(SELECT MIN(v.enquiry_user_id) FROM enquiry_users v WHERE v.enquiry_id=e.enquiry_id)${usersJoin}${productJoin}${w.sql} ORDER BY ${order} ${sortKey==='id'?'DESC':dir},e.enquiry_id DESC${limit}`,rowParams);
 const data:Record<string,any>[]=rows.map(r=>enrich(r,'by-user'));
 // Sequelize's hasMany include returns every enquiry_users row, not merely the first associated product.
 // Fetch all children in a second bounded query (the ?all case intentionally follows legacy's unbounded semantics).
 if(data.length){
  const enquiryIds=rows.map(r=>Number(r.id));
  const children=await query(`SELECT eu.enquiry_id,eu.enquiry_user_id AS id,eu.uuid,eu.company_id,eu.product_id,eu.product_name,eu.enquiry_status,eu.is_delete,eu.created_at,eu.updated_at,pr.product_id AS joined_product_id,pr.title AS joined_product_title,pr.slug AS joined_product_slug,cat.name AS joined_product_category,sub.name AS joined_product_sub_category FROM enquiry_users eu LEFT JOIN products pr ON pr.product_id=eu.product_id LEFT JOIN categories cat ON cat.category_id=pr.category LEFT JOIN sub_categories sub ON sub.sub_category_id=pr.sub_category WHERE eu.enquiry_id IN (${enquiryIds.map(()=>'?').join(',')}) ORDER BY eu.enquiry_user_id`,enquiryIds);
  const grouped=new Map<number,Record<string,unknown>[]>();
  for(const c of children){
   const {joined_product_id,joined_product_title,joined_product_slug,joined_product_category,joined_product_sub_category,...raw}=plain(c);
   delete raw.enquiry_id;
   const product=joined_product_id===null?null:{id:joined_product_id,title:joined_product_title,slug:joined_product_slug,
    Categories:joined_product_category===null?null:{name:joined_product_category},
    SubCategories:joined_product_sub_category===null?null:{name:joined_product_sub_category}};
   const id=Number(c.enquiry_id),record={...raw,Products:product};
   if(!grouped.has(id))grouped.set(id,[]);
   grouped.get(id)!.push(record);
  }
  data.forEach((record,index)=>{record.enquiry_users=grouped.get(enquiryIds[index])??[];});
 }
 return reply({data,filteredRecords:total,totalRecords:total,isAll});
}
export async function bulk179Enquiries(req:NextRequest,action:Action):Promise<Response>{
 try{
  switch(action){
   case 'count':return await counts();
   case 'user-count':return reply({total:await scalar('SELECT COUNT(*) AS total FROM open_enquriys')});
   case 'lead-count':return await leadCount(req);
   case 'list':return await allList();
   case 'grid':return await grid(req);
   case 'filtered':return await filtered(req);
   case 'by-user':return await byUser(req);
  }
 }catch(e){if(e instanceof Error&&e.message==='LOCAL_DB_NOT_CONFIGURED')return reply({error:'Local database not configured'},503);if(e instanceof Error&&['BAD_FILTER','BAD_DATE'].includes(e.message))return reply({error:'Invalid filter'},400);console.error('BULK179 enquiries GET failed',e);return reply({error:'Server Error'},500);}
}
