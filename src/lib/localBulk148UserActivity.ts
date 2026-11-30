/** BULK148 — native, read-only User Activity module. Source: legacy controllers/userActivityController.js */
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const unavailable=()=>reply({error:'Local database unavailable'},503);
const pool=()=>localAccountDatabase();
const activityFields='a.user_activity_id AS id,a.uuid,a.user_id,a.type,a.is_side,a.created_at,a.updated_at';
const details=`FROM user_activity a LEFT JOIN users u ON u.user_id=a.user_id LEFT JOIN company_info c ON c.company_id=u.company_id`;
const iso=(date:unknown)=>date instanceof Date?date.toISOString():date;
interface Activity extends RowDataPacket {id:number;uuid:string;user_id:number;type:string|null;is_side:string|null;created_at:Date|null;updated_at:Date|null;}
interface Count extends RowDataPacket {total:number;}
function base(r:Activity){return {id:r.id,uuid:r.uuid,user_id:r.user_id,type:r.type,is_side:r.is_side,created_at:iso(r.created_at),updated_at:iso(r.updated_at)};}

export async function listUserActivity(){
 const db=pool();if(!db)return unavailable();
 try{
  const [rows]=await db.query<(Activity&{user_present:number|null;fname:string|null;lname:string|null;email:string|null;mobile:string|null;is_seller:number|null;organization_name:string|null})[]>(`SELECT ${activityFields},u.user_id AS user_present,u.fname,u.lname,u.email,u.mobile,u.is_seller,c.organization_name ${details} ORDER BY a.user_activity_id ASC`);
  return reply(rows.map(r=>{
   const out:Record<string,unknown>=base(r);
   out.user_fname=r.fname||null;out.user_lname=r.lname||null;
   if(r.user_present!==null){out.user_email=r.email||null;out.user_mobile=r.mobile||null;}
   out.user_type=r.user_present!==null&&r.is_seller!==null?(Number(r.is_seller)===1?'Seller':'Buyer'):'';
   out.company_name=r.organization_name||null;
   return out;
  }));
 }catch{return unavailable();}
}

export async function countUserActivity(){
 const db=pool();if(!db)return unavailable();
 try{
  const [rows]=await db.query<(RowDataPacket&{total:number;UserInactiveStatus:number;UserActiveStatus:number;UserApprove:number;UserDeleted:number})[]>(`SELECT
   (SELECT COUNT(*) FROM user_activity) AS total,
   (SELECT COUNT(*) FROM users u WHERE u.status=0 AND u.user_id IN (SELECT DISTINCT user_id FROM user_activity)) AS UserInactiveStatus,
   (SELECT COUNT(*) FROM users u WHERE u.status=1 AND u.user_id IN (SELECT DISTINCT user_id FROM user_activity)) AS UserActiveStatus,
   (SELECT COUNT(*) FROM users u WHERE u.is_approve=1 AND u.user_id IN (SELECT DISTINCT user_id FROM user_activity)) AS UserApprove,
   (SELECT COUNT(*) FROM users u WHERE u.is_delete=1 AND u.user_id IN (SELECT DISTINCT user_id FROM user_activity)) AS UserDeleted`);
  const r=rows[0];return reply({total:r?.total??0,UserInactiveStatus:r?.UserInactiveStatus??0,UserActiveStatus:r?.UserActiveStatus??0,UserApprove:r?.UserApprove??0,UserDeleted:r?.UserDeleted??0});
 }catch{return unavailable();}
}

export async function userActivityByUser(raw:string){
 const db=pool();if(!db)return unavailable();if(!/^\d{1,15}$/.test(raw))return reply({error:'Invalid user_id'},400);
 try{
  const [[activities],[users]]=await Promise.all([
   db.execute<Activity[]>(`SELECT ${activityFields} FROM user_activity a WHERE a.user_id=? ORDER BY a.user_activity_id ASC`,[raw]),
   db.execute<(RowDataPacket&{fname:string|null;lname:string|null;status:number|null;is_seller:number|null;updated_at:Date|null})[]>('SELECT fname,lname,status,is_seller,updated_at FROM users WHERE user_id=? LIMIT 1',[raw]),
  ]);
  const u=users[0];return reply({user_fname:u?.fname||null,user_lname:u?.lname||null,user_status:u?.status||null,user_is_seller:u?.is_seller||null,user_updated_at:u?.updated_at?iso(u.updated_at):null,user_activity:activities.map(base)});
 }catch{return unavailable();}
}

export async function userActivityServerSide(req:NextRequest){
 const db=pool();if(!db)return unavailable();const q=req.nextUrl.searchParams;
 const page=Number(q.get('page')??'1'),limit=Number(q.get('limit')??'10');
 if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(limit)||limit<1||limit>100||!Number.isSafeInteger((page-1)*limit))return reply({error:'Invalid pagination'},400);
 const sorts:Record<string,string>={id:'a.user_activity_id',created_at:'a.created_at',updated_at:'a.updated_at',user_name:'a.user_activity_id',user_company_name:'c.organization_name',user_email:'u.email',user_mobile:'u.mobile',user_status:'u.status',user_is_seller:'u.is_seller'};
 const requested=q.get('sortBy')??'id',order=sorts[requested]??'a.user_activity_id';
 const direction=(q.get('sort')??'DESC')==='DESC'?'DESC':'ASC';
 const search=q.get('search')??'';if(search.length>255)return reply({error:'Search too long'},400);
 const where=search?`WHERE (CONCAT(u.fname,' ',u.lname) LIKE ? OR u.email LIKE ? OR u.mobile LIKE ? OR c.organization_name LIKE ?)` : '';
 const args=search?Array(4).fill('%'+search+'%') as string[]:[];
 try{
  const [[all],[filtered],[rows]]=await Promise.all([
   db.query<Count[]>('SELECT COUNT(*) AS total FROM user_activity'),
   db.execute<Count[]>(`SELECT COUNT(*) AS total ${details} ${where}`,args),
   db.query<(Activity&{fname:string|null;lname:string|null;email:string|null;mobile:string|null;status:number|null;is_seller:number|null;organization_name:string|null;organization_slug:string|null;user_present:number|null})[]>(`SELECT ${activityFields},u.user_id AS user_present,u.fname,u.lname,u.email,u.mobile,u.status,u.is_seller,c.organization_name,c.organization_slug ${details} ${where} ORDER BY ${order} ${direction} LIMIT ? OFFSET ?`,[...args,limit,(page-1)*limit]),
  ]);
  return reply({data:rows.map(r=>({id:r.id,user_id:r.user_id,user_company_name:r.organization_name||null,user_company_slug:r.organization_slug||null,user_name:r.user_present!==null?`${r.fname} ${r.lname}`:null,user_email:r.user_present!==null?r.email:null,user_mobile:r.user_present!==null?r.mobile:null,user_status:r.user_present!==null?r.status:null,user_is_seller:r.user_present!==null?r.is_seller:null,created_at:iso(r.created_at),updated_at:iso(r.updated_at)})),totalRecords:all[0]?.total??0,filteredRecords:filtered[0]?.total??0});
 }catch{return unavailable();}
}
