/** Token-owned, read-only designation options for signed-in profile editing. */
import 'server-only';
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {ownBearer} from '@/lib/localBulk183UsersCore';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store','Vary':'Authorization','X-Content-Type-Options':'nosniff'};
const reply=(body:unknown,status=200):Response=>Response.json(body,{status,headers});
export async function GET(req:NextRequest):Promise<Response>{
 try{
  const actor=await ownBearer(req);
  if(!actor)return reply({message:'Sign in required'},401);
  const db=localAccountDatabase();
  if(!db)return reply({message:'Profile lookup temporarily unavailable'},503);
  const [rows]=await db.execute<RowDataPacket[]>(
   'SELECT designation_id AS id,name FROM designations WHERE status=? ORDER BY name ASC,designation_id ASC LIMIT 250',[1]);
  return reply(rows);
 }catch(err){
  console.error('Profile designation lookup failed',err instanceof Error?err.message:'unknown');
  return reply({message:'Profile designation lookup temporarily unavailable'},503);
 }
}
