/** BULK233: limited read-only fallback when native rich Seller list returns 503.
 * Reuses real DB counts and rejects non-baseline filters; never returns fabricated data.
 * The signed Admin session guard MUST be checked in the calling route.
 */
import 'server-only';
import type {RowDataPacket} from 'mysql2';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
export type BaselineSellerGrid={data:Record<string,unknown>[];totalRecords:number;filteredRecords:number};
export async function bulk233SellerBaseline(q:URLSearchParams):Promise<BaselineSellerGrid|null>{
  const permitted=new Set(['kind','action','variant','page','limit','sortBy','sort']);
  if([...q.keys()].some(k=>!permitted.has(k)||q.getAll(k).length!==1))return null;
  const variant=q.get('variant')??'all';if(variant!=='all'&&variant!=='inactive')return null;
  const rawPage=q.get('page')??'1',rawLimit=q.get('limit')??'25';
  if(!/^[1-9]\d{0,5}$/.test(rawPage)||!/^(10|25|50|100)$/.test(rawLimit))return null;
  const page=Number(rawPage),limit=Number(rawLimit);if((page-1)*limit>1_000_000)return null;
  const allowedOrder:Record<string,string>={id:'u.user_id',organization_name:'ci.organization_name',created_at:'u.created_at',updated_at:'u.updated_at',approve_date:'u.approve_date'};
  const sortBy=q.get('sortBy')??'id';if(!Object.hasOwn(allowedOrder,sortBy))return null;
  const sort=q.get('sort')??'DESC';if(sort!=='ASC'&&sort!=='DESC')return null;
  const db=localAccountDatabase();if(!db)return null;
  const where='u.is_seller=1 AND u.is_delete=0 AND u.member_role=1 AND u.is_complete=1 AND u.is_approve=1 AND u.status=?';
  const bind=[variant==='inactive'?0:1];
  const [countRows]=await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM users u WHERE ${where}`,bind);
  const [rows]=await db.query<RowDataPacket[]>(`SELECT u.user_id AS id,u.company_id,u.fname,u.lname,u.email,u.mobile,
    u.status,u.is_approve,u.is_delete,u.is_seller,u.created_at,u.updated_at,u.approve_date,
    ci.organization_name,ci.organization_slug,ci.designation,ci.company_email,ci.company_website
    FROM users u LEFT JOIN company_info ci ON ci.company_id=u.company_id
    WHERE ${where} ORDER BY ${allowedOrder[sortBy]} ${sort},u.user_id DESC LIMIT ? OFFSET ?`,[...bind,limit,(page-1)*limit]);
  const total=Number(countRows[0]?.n??0);if(!Number.isSafeInteger(total)||total<0)return null;
  const data=rows.map(r=>({
    id:r.id,company_id:r.company_id,fname:r.fname,lname:r.lname,
    full_name:[r.fname,r.lname].filter(Boolean).join(' '),email:r.email,mobile:r.mobile,
    status:r.status,is_approve:r.is_approve,is_delete:r.is_delete,is_seller:r.is_seller,
    getStatus:Number(r.status)===1?'Active':'Inactive',getApproved:Number(r.is_approve)===1?'Approved':'Not Approved',
    organization_name:r.organization_name??null,organization_slug:r.organization_slug??null,
    designation:r.designation??null,company_email:r.company_email??null,company_website:r.company_website??null,
    country_name:null,state_name:null,city_name:null,category_name:null,sub_category_name:null,
    coreactivity_name:null,activity_name:null,membership_plan_name:null,user_count:null,
    created_at:r.created_at,updated_at:r.updated_at,approve_date:r.approve_date,
  }));
  return {data,totalRecords:total,filteredRecords:total};
}