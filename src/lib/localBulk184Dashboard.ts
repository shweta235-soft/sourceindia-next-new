/** BULK184 original userDashbordController buyer-interest GET responses.
 * Public interest taxonomy remains public. User-specific selections require an owned JWT.
 */
import 'server-only';
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {ownBearer,reply,id} from '@/lib/localBulk183UsersCore';

const taxonomyQuery=`SELECT interest_category_id AS id,uuid,name,color,file_id,status,created_at,updated_at FROM interest_categories ORDER BY interest_category_id DESC`;
const childQuery=`SELECT interest_sub_category_id AS id,uuid,name,interest_category_id,status,created_at,updated_at FROM interest_sub_categories ORDER BY interest_sub_category_id ASC`;
export async function bulk184DashboardRead(req:NextRequest,action:'buyer-interest'|'get-buyer-interest'):Promise<Response>{
 const db=localAccountDatabase();if(!db)return reply({error:'Local database unavailable'},503);
 let uid:number|undefined;
 if(action==='get-buyer-interest'){
  const search=new URL(req.url).searchParams;
  const value=search.get('userId');
  if(!value)return reply({error:'User ID is required'},401);
  const requested=id(value);if(!requested)return reply({error:'Invalid userId'},400);
  const actor=await ownBearer(req);
  if(!actor)return reply({message:'Authentication required'},401);
  if(requested!==actor.id)return reply({message:'Cannot access another buyer interest'},403);
  uid=requested;
 }
 try{
  const [categories,subcategories]=await Promise.all([
   db.execute<RowDataPacket[]>(taxonomyQuery),
   db.execute<RowDataPacket[]>(childQuery)
  ]);
  const coreArr:Record<string,RowDataPacket[]>={};
  for(const c of categories[0])coreArr[String(c.id)]=subcategories[0].filter(sub=>Number(sub.interest_category_id)===Number(c.id));
  if(action==='buyer-interest')return reply({categories:categories[0],subCategories:coreArr});
  const [selected]=await db.execute<RowDataPacket[]>('SELECT core_activity_id,activity_id FROM buyerinterests WHERE buyer_id=? ORDER BY buyerinterest_id ASC',[uid!]);
  const checked:Record<string,number[]>={};
  for(const r of selected){const categoryId=String(r.core_activity_id);(checked[categoryId]??=[]).push(Number(r.activity_id));}
  return reply({categories:categories[0],subCategories:coreArr,checked});
 }catch(err){console.error('BULK184 dashboard GET',err instanceof Error?err.message:'unknown');
  return reply({error:action==='buyer-interest'?'Failed to fetch buyer interest data':'Failed to fetch buyer interest'},500);
 }
}
