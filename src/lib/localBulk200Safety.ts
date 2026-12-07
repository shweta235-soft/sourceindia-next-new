/** BULK200 QA guard. Requires independent explicit enablement for every side effect. */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';

export const bulk200Json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export const bulk200Id=(v:unknown):number|null=>typeof v==='string'&&/^[1-9]\d{0,14}$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;
export function bulk200QaGate(req:NextRequest,flag:string):Response|null{
 const env=process.env;
 const db=(env.DB_NAME??'').trim();const host=(env.DB_HOST??'').trim().toLowerCase();
 if(productionWritesEnabled())return productionAdminWriteGate(req);
 if(env.NODE_ENV==='production'||!['127.0.0.1','localhost','::1'].includes(host)
   ||!/(^|[_-])(qa|test|sandbox)([_-]|$)/i.test(db)
   ||env.BULK200_QA_DB_ACK!==db||env[flag]!=='YES')return bulk200Json({message:'BULK200 side effects disabled outside isolated QA.'},403);
 const expected=env.BULK200_QA_TOKEN??'';
 if(expected.length<32||req.headers.get('x-sourceindia-qa-token')!==expected)return bulk200Json({message:'QA authorization required.'},403);
 const session=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
 if(!session)return bulk200Json({message:'Admin login required.'},401);
 const origin=req.headers.get('origin');
 if(!origin||origin!==new URL(req.url).origin)return bulk200Json({message:'Same-origin request required.'},403);
 return null;
}
export async function bulk200VerifyDb(conn:PoolConnection){
 const [rows]=await conn.execute<RowDataPacket[]>('SELECT DATABASE() AS name');
 if(rows.length!==1||rows[0].name!==process.env.DB_NAME||(!productionWritesEnabled()&&rows[0].name!==process.env.BULK200_QA_DB_ACK))
  throw Error('QA_DATABASE_MISMATCH');
}
