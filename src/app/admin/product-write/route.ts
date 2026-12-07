/** BULK251: signed Admin cookie-scoped product write bridge. */
import type { NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { adminSessionCookie, readAdminSession } from '@/lib/adminSession';
import { localAccountDatabase } from '@/lib/localAccountDatabase';
import { productionWritesEnabled } from '@/lib/sourceindiaProductionWrites';
import { createProduct, appendImages } from '@/lib/localBulk189ProductWrites';
import { update } from '@/lib/localBulk188Products';
export const runtime='nodejs';
const fail=(message:string,status:number)=>Response.json({message},{status,headers:{'Cache-Control':'no-store'}});
async function gate(req:NextRequest):Promise<Response|null>{
 const session=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
 if(!session)return fail('Admin login required.',401);
 if(!productionWritesEnabled())return fail('Product writes disabled for this environment.',403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return fail('Same-origin request required.',403);
 const pool=localAccountDatabase();if(!pool)return fail('Local database unavailable.',503);
 try{
  const [rows]=await pool.execute<RowDataPacket[]>(`SELECT a.admin_id FROM admins a LEFT JOIN roles r ON r.role_id=a.role
   WHERE a.admin_id=? AND a.status=1 AND LOWER(TRIM(r.name))='admin' LIMIT 1`,[session.id]);
  if(!rows.length)return fail('Active Admin role required.',403);
 }catch{return fail('Admin permission check unavailable.',503);}
 return null;
}
export async function POST(req:NextRequest){
 const denied=await gate(req);if(denied)return denied;
 const op=req.nextUrl.searchParams.get('op');
 if(op==='images'){
  const id=req.nextUrl.searchParams.get('id')??'';
  if(!/^[1-9]\d{0,9}$/.test(id))return fail('Invalid product ID.',400);
  return appendImages(req,id);
 }
 if(op)return fail('Unsupported product operation.',405);
 return createProduct(req);
}
export async function PUT(req:NextRequest){
 const denied=await gate(req);if(denied)return denied;
 const id=req.nextUrl.searchParams.get('id')??'';
 if(!/^[1-9]\d{0,9}$/.test(id))return fail('Invalid product ID.',400);
 return update(req,id);
}
