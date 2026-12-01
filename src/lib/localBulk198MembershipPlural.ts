/** BULK198: legacy plural Membership Plans read contract.
 * Express legacy: membershipPlansRoutes.js -> membershipPlansController.getAllMembershipPlan.
 * This is NOT the singular /membership_plan list: it supports optional is_delete and does not add getStatus.
 * Read only. Does not change existing completed membership module or database schema.
 */
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const respond=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const select=`membership_plan_id AS id,uuid,name,sub_title,status,price,free,user,enquiries,category,product,is_default,expire_days,is_delete,elcina_plan,created_at,updated_at`;

/** Match Express findAll({where: optional is_delete, order: [['id','ASC']]}) on the mapped PK. */
export async function getPluralMembershipPlans(req:NextRequest):Promise<Response>{
 const values=req.nextUrl.searchParams.getAll('is_delete');
 if(values.length>1)return respond({message:'Only one is_delete filter is allowed'},400);
 let filter:number|null=null;
 if(values.length===1){
  const input=values[0].trim();
  if(!/^-?\d{1,10}$/.test(input))return respond({message:'Invalid is_delete filter'},400);
  const n=Number(input);
  if(!Number.isSafeInteger(n)||n < -2147483648||n > 2147483647)return respond({message:'Invalid is_delete filter'},400);
  filter=n;
 }
 const pool=localAccountDatabase();
 if(!pool)return respond({message:'Local database not configured'},503);
 try{
  const where=filter===null?'':' WHERE is_delete=?';
  const [rows]=await pool.execute<RowDataPacket[]>(`SELECT ${select} FROM membership_plans${where} ORDER BY membership_plan_id ASC`,filter===null?[]:[filter]);
  return respond(rows);
 }catch{
  return respond({message:'Failed to load membership plans'},500);
 }
}
