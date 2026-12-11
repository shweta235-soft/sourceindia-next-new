import 'server-only';
import {timingSafeEqual} from 'node:crypto';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import type {NextRequest} from 'next/server';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {adminFaqSameOrigin} from '@/lib/localAdminFaqAuth';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {integrationEnabled,integrationPort} from '@/lib/isolatedIntegrationGate';

const deny=(status:number)=>Response.json({message:'Isolated integration request denied.'},{status,headers:{'Cache-Control':'no-store'}});
export async function integrationAdmin(req:NextRequest,c:PoolConnection){
  if(!integrationEnabled())return deny(403);
  const session=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
  if(!session)return deny(401);
  const secret=Buffer.from(process.env.SOURCEINDIA_INTEGRATION_TOKEN??'');
  const proof=Buffer.from(req.headers.get('x-sourceindia-qa-token')??'');
  if(!adminFaqSameOrigin(req)||secret.length<32||proof.length!==secret.length||!timingSafeEqual(proof,secret))return deny(403);
  const [rows]=await c.execute<RowDataPacket[]>(`SELECT DATABASE() db,SUBSTRING_INDEX(CURRENT_USER(),'@',1) account
    FROM admins a JOIN roles r ON a.role=r.role_id WHERE a.admin_id=? AND a.status=1
    AND r.status=1 AND r.is_delete=0 AND LOWER(r.name)='admin' LOCK IN SHARE MODE`,[Number(session.id)]);
  return rows.length===1&&rows[0].db===process.env.DB_NAME&&rows[0].account===process.env.DB_USER?null:deny(403);
}

// Dedicated QA alias reaches the catch-all without shadowing native routes.
// Only one disposable ticket category can be updated or deleted.
export async function isolatedBridgeTarget(request:Request,url:URL){
  if(!integrationEnabled()||url.search)return deny(403);
  const id=process.env.SOURCEINDIA_QA_TICKET_ID??'';
  const base='/v2/api/qa-legacy/ticket_categories',detail=base+'/'+id;
  if(!/^[1-9]\d{0,9}$/.test(id)||id==='1')return deny(403);
  const paths:Record<string,string>={POST:base,GET:detail,HEAD:detail,OPTIONS:detail,PUT:detail,PATCH:detail+'/status',DELETE:detail};
  if(paths[request.method]!==url.pathname)return deny(404);
  const c=await localAccountDatabase()?.getConnection();
  if(!c)return deny(503);
  try{
    const denied=await integrationAdmin(request as NextRequest,c);
    if(denied)return denied;
    if(request.method==='DELETE'){
      if(request.headers.get('x-sourceindia-confirm-delete')!=='permanent')return deny(403);
      const [links]=await c.execute<RowDataPacket[]>(`SELECT 1 FROM tickets WHERE category=?
        UNION ALL SELECT 1 FROM roles WHERE ticket_category=?
        UNION ALL SELECT 1 FROM admins WHERE ticket_category=? LIMIT 1`,[id,id,id]);
      if(links.length)return deny(409);
    }
  }finally{c.release()}
  const key=process.env.SOURCEINDIA_INNER_BRIDGE_SECRET??'';
  if(key.length<32)return deny(403);
  return {path:url.pathname.replace('/qa-legacy/','/'),key,port:integrationPort(process.env.SOURCEINDIA_QA_BRIDGE_PORT)};
}
