/** BULK182: Native SQL equivalents of seven legacy Users GETs.
 * User-list exports intentionally require an authenticated admin session and never expose credential fields.
 */
import 'server-only';
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {bulk221HistoryPredicate} from '@/lib/localBulk221HistoryFilter';

type Method='all'|'all_users'|'server-side'|'count'|'countries'|'states'|'cities';
type Arg=string|number|null;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function numberParam(value:string|null,fallback:number,max:number){if(value===null)return fallback;if(!/^\d{1,9}$/.test(value))return null;const n=Number(value);return n>=1&&n<=max?n:null;}
function safeSort(raw:string|null):'ASC'|'DESC'{return raw==='ASC'||raw==='DESC'?raw:'ASC';}
const allowedSort:Record<string,string>={id:'u.user_id',steps:'u.step',created_at:'u.created_at',updated_at:'u.updated_at',organization_name:'co.organization_name',fname:'u.fname',lname:'u.lname',email:'u.email',mobile:'u.mobile',status:'u.status',is_seller:'u.is_seller',elcina_member:'u.elcina_member',country:'u.country',state:'u.state',city:'u.city',country_name:'cn.name',state_name:'st.name',city_name:'ct.name',full_name:"CONCAT(COALESCE(u.fname,''),' ',COALESCE(u.lname,''))"};
const userFields='u.user_id AS id,u.fname,u.lname,u.email,u.mobile,u.alternate_number,u.country_code,u.step,u.mode,u.country,u.state,u.city,u.address,u.zipcode,u.company_id,u.elcina_member,u.is_seller,u.membership_plan_id,u.plan_price,u.file_id,u.company_file_id,u.status,u.payment_status,u.is_approve,u.is_otp,u.approve_date,u.is_email_verify,u.is_complete,u.featured_company,u.user_company,u.is_intrest,u.step_decline,u.is_new,u.step_prograss,u.website,u.products,u.request_admin,u.is_delete,u.is_mail_test,u.is_admin,u.aal_test_mail,u.is_trading,u.walkin_buyer,u.is_walkin_new,u.member_role,u.is_profile,u.is_company,u.is_product,u.created_at,u.updated_at';
// Preserve the original association names without returning password, real_password, otp, token or remember_token.
const joins=' LEFT JOIN company_info co ON co.company_id=u.company_id LEFT JOIN countries cn ON cn.country_id=u.country LEFT JOIN states st ON st.state_id=u.state LEFT JOIN cities ct ON ct.city_id=u.city';
const joinedFields=`${userFields},co.company_id AS co_id,co.organization_name,co.organization_slug,co.designation,co.company_website,co.company_email,co.organization_quality_certification,co.membership_plan AS co_membership_plan,co.core_activity AS co_core_activity,co.activity AS co_activity,cn.country_id AS cn_id,cn.name AS cn_name,st.state_id AS st_id,st.name AS st_name,ct.city_id AS ct_id,ct.name AS ct_name`;
function record(v:RowDataPacket){const o:Record<string,unknown>={};for(const [k,val] of Object.entries(v))if(k!=='constructor')o[k]=val;return o;}
function location(kind:'countries'|'states'|'cities',v:RowDataPacket){const obj=record(v);return obj;}
async function query(sql:string,args:Arg[]=[]):Promise<RowDataPacket[]>{const db=localAccountDatabase();if(!db)throw new Error('LOCAL_DB_NOT_CONFIGURED');const [rows]=await db.execute<RowDataPacket[]>(sql,args);return rows;}
async function locations(req:NextRequest,kind:'countries'|'states'|'cities'){
 const sp=new URL(req.url).searchParams;
 const table={countries:'countries',states:'states',cities:'cities'}[kind];
 const cols={countries:'country_id AS id,uuid,sortname,name,phonecode',states:'state_id AS id,uuid,name,country_id',cities:'city_id AS id,uuid,name,state_id'}[kind];
 const conditions:string[]=[],params:Arg[]=[];
 // Express overrides country_id/state_id when name is provided.
 const name=sp.get('name');const foreign=kind==='states'?'country_id':kind==='cities'?'state_id':null;
 if(name){if(name.length>150)return reply({error:'Invalid name'},400);conditions.push('name=?');params.push(name);}
 else if(foreign&&sp.get(foreign)!==null){const id=sp.get(foreign)!;if(!/^\d{1,12}$/.test(id)||!Number.isSafeInteger(Number(id)))return reply({error:'Invalid '+foreign},400);conditions.push(foreign+'=?');params.push(Number(id));}
 const result=await query(`SELECT ${cols} FROM ${table}${conditions.length?' WHERE '+conditions.join(' AND '):''}`,params);
 return reply(result.map(v=>location(kind,v)));
}
function mappedServer(v:RowDataPacket){return {
 id:v.id,full_name:`${v.fname??''} ${v.lname??''}`,email:v.email,mobile:v.mobile,
 organization_name:v.organization_name??null,organization_slug:v.organization_slug??null,
 country:v.country,state:v.state,city:v.city,country_name:v.cn_name??null,state_name:v.st_name??null,city_name:v.ct_name??null,
 elcina_member:v.elcina_member,is_seller:v.is_seller,step:v.step,steps:v.step,status:v.status,is_approve:v.is_approve,is_delete:v.is_delete,is_complete:v.is_complete,member_role:v.member_role,role:Number(v.is_seller)===1?'Seller':'Buyer',created_at:v.created_at,updated_at:v.updated_at,
};}
function inDateRange(sp:URLSearchParams){const range=(sp.get('dateRange')??'').trim().toLowerCase().replace(/\s+/g,'');if(!range)return null;
 const now=new Date(),start=new Date(now),end=new Date(now);const startDay=(d:Date)=>d.setHours(0,0,0,0);const endDay=(d:Date)=>d.setHours(23,59,59,999);
 if(range==='today')startDay(start);
 else if(range==='yesterday'){start.setDate(start.getDate()-1);startDay(start);end.setDate(end.getDate()-1);endDay(end);}
 else if(range==='last7days'||range==='last30days'||/^\d{1,4}$/.test(range)){const days=range==='last7days'?7:range==='last30days'?30:Number(range);if(days<1||days>3650)throw new Error('BAD_RANGE');start.setDate(start.getDate()-days+1);startDay(start);}
 else if(range==='thismonth'){start.setDate(1);startDay(start);}
 else if(range==='lastmonth'){start.setDate(1);start.setMonth(start.getMonth()-1);startDay(start);end.setDate(0);endDay(end);}
 else if(range==='customrange'){const a=sp.get('startDate'),b=sp.get('endDate');if(!a||!b||!/\d{4}-\d\d-\d\d/.test(a)||!/\d{4}-\d\d-\d\d/.test(b))throw new Error('BAD_RANGE');start.setTime(new Date(a+'T00:00:00').getTime());end.setTime(new Date(b+'T23:59:59').getTime());if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||start>end)throw new Error('BAD_RANGE');}
 else throw new Error('BAD_RANGE');
 const sqlDate=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
 return [sqlDate(start),sqlDate(end)];}
function serverFilters(sp:URLSearchParams){const where:string[]=[],params:Arg[]=[];
  const bucket=bulk221HistoryPredicate(sp.get('mail_type'));if(bucket===false)throw new Error('BAD_FILTER');if(bucket){where.push(bucket.sql);params.push(...bucket.params);}
 const fields:Record<string,string>={customerId:'CAST(u.user_id AS CHAR)',firstName:'u.fname',lastName:'u.lname',mobile:'u.mobile',organizationName:'co.organization_name',email:'u.email'};
 for(const [name,col] of Object.entries(fields)){const value=sp.get(name)?.trim();if(value){if(value.length>150)throw new Error('BAD_FILTER');where.push(`${col} LIKE ?`);params.push('%'+value+'%');}}
 for(const [name,col] of Object.entries({step:'u.step',country:'u.country',state:'u.state',city:'u.city'})){const value=sp.get(name)?.trim();if(value){if(value.length>150)throw new Error('BAD_FILTER');where.push(`${col}=?`);params.push(value);}}
 const search=sp.get('search')?.trim();if(search){if(search.length>150)throw new Error('BAD_FILTER');const cols=["CONCAT_WS(' ',u.fname,u.lname)",'u.email','u.mobile','co.organization_name','u.country','u.state','u.city','cn.name','st.name','ct.name'];where.push('('+cols.map(v=>v+' LIKE ?').join(' OR ')+')');params.push(...cols.map(()=>'%'+search+'%'));}
 const dates=inDateRange(sp);if(dates){where.push('u.created_at BETWEEN ? AND ?');params.push(...dates);}
 return {where:where.length?' WHERE '+where.join(' AND '):'',params};}
async function serverSide(req:NextRequest){const sp=new URL(req.url).searchParams;const page=numberParam(sp.get('page'),1,1000000),limit=numberParam(sp.get('limit'),10,100);if(page===null||limit===null)return reply({error:'Invalid pagination'},400);
 let filters:ReturnType<typeof serverFilters>;try{filters=serverFilters(sp);}catch{return reply({error:'Invalid filter or date range'},400);}
 const sortBy=sp.get('sortBy')??'id',direction=safeSort(sp.get('sort'));
 const order=allowedSort[sortBy]?`${allowedSort[sortBy]} ${direction}`:'u.user_id DESC';
 const total=Number((await query('SELECT COUNT(*) AS total FROM users'))[0]?.total??0);
 const filtered=Number((await query('SELECT COUNT(*) AS total FROM users u'+joins+filters.where,filters.params))[0]?.total??0);
 const rows=await query(`SELECT ${joinedFields} FROM users u${joins}${filters.where} ORDER BY ${order}, u.user_id DESC LIMIT ? OFFSET ?`,[...filters.params,limit,(page-1)*limit]);
 return reply({data:rows.map(mappedServer),totalRecords:total,filteredRecords:filtered});
}
async function allUsers(){const rs=await query(`SELECT ${joinedFields},mp.name AS membership_name,ca.name AS core_name,a.name AS activity_name FROM users u${joins} LEFT JOIN membership_plans mp ON mp.membership_plan_id=co.membership_plan LEFT JOIN core_activities ca ON ca.core_activity_id=co.core_activity LEFT JOIN activities a ON a.activity_id=co.activity ORDER BY u.user_id ASC`);
 return reply(rs.map(v=>{const result=record(v);for(const key of ['co_id','organization_name','organization_slug','designation','company_website','company_email','organization_quality_certification','co_membership_plan','co_core_activity','co_activity','cn_id','cn_name','st_id','st_name','ct_id','ct_name','membership_name','core_name','activity_name'])delete result[key];
 return {...result,
 company_info:v.co_id===null?null:{id:v.co_id,organization_name:v.organization_name,designation:v.designation,company_website:v.company_website,company_email:v.company_email,organization_quality_certification:v.organization_quality_certification,MembershipPlan:v.membership_name?{id:v.co_membership_plan,name:v.membership_name}:null,CoreActivity:v.core_name?{id:v.co_core_activity,name:v.core_name}:null,Activity:v.activity_name?{id:v.co_activity,name:v.activity_name}:null},
 country_data:v.cn_id===null?null:{id:v.cn_id,name:v.cn_name},state_data:v.st_id===null?null:{id:v.st_id,name:v.st_name},city_data:v.ct_id===null?null:{id:v.ct_id,name:v.ct_name},
 getStatus:v.status===1?'Active':'Inactive',getApproved:v.is_approve===1?'Approved':'Not Approved',getUserStatus:v.is_seller===1?'Seller':'Buyer',country_name:v.cn_name??'NA',state_name:v.st_name??'NA',city_name:v.ct_name??'NA',company_name:v.organization_name??null,designation:v.designation??null,company_website:v.company_website??null,company_email:v.company_email??null,membership_plan_name:v.membership_name??'NA',coreactivity_name:v.core_name??'NA',activity_name:v.activity_name??'NA',quality_certification:v.organization_quality_certification??null,category_names:'NA',sub_category_names:'NA'};}));}
export async function bulk182Users(req:NextRequest,method:Method):Promise<Response>{
 try{
  if(method==='countries'||method==='states'||method==='cities')return await locations(req,method);
  if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return reply({message:'Admin session required'},401);
  if(method==='count')return reply({total:Number((await query('SELECT COUNT(*) AS total FROM users'))[0]?.total??0)});
  if(method==='all')return reply((await query('SELECT user_id AS id,fname,lname FROM users')).map(record));
  if(method==='server-side')return await serverSide(req);
  return await allUsers();
 }catch(e){console.error('BULK182 users GET failed',e);return reply({error:'Server Error'},e instanceof Error&&e.message==='LOCAL_DB_NOT_CONFIGURED'?503:500);}
}
