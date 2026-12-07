/** BULK241/BULK242: release opt-in; never toggle in a client component. */
import {readAdminSession, adminSessionCookie} from '@/lib/adminSession';
import {type NextRequest} from 'next/server';
import 'server-only';

export function productionWritesEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.SOURCEINDIA_ENABLE_PRODUCTION_WRITES === 'true';
}

/** Real mail transport is opt-in and refuses unauthenticated nonlocal SMTP. */
export type ProductionSmtp = {host:string;port:number;from:string;user:string|null;password:string|null;secure:boolean;requireTLS:boolean};
export function productionSmtpConfig(env: NodeJS.ProcessEnv = process.env): ProductionSmtp|null {
  if(!productionWritesEnabled(env))return null;
  const host=(env.SOURCEINDIA_SMTP_HOST??'').trim();
  const port=Number(env.SOURCEINDIA_SMTP_PORT??'0');
  const from=(env.SOURCEINDIA_SMTP_FROM??'').trim();
  const user=(env.SOURCEINDIA_SMTP_USER??'').trim();
  const password=env.SOURCEINDIA_SMTP_PASSWORD??'';
  const loopback=['localhost','127.0.0.1','::1'].includes(host.toLowerCase());
  if(!host||/[\s\r\n]/.test(host)||!Number.isInteger(port)||port<1||port>65535||
    !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(from)||
    (!loopback&&(!user||!password||![465,587].includes(port))))return null;
  return {host,port,from,user:user||null,password:password||null,secure:port===465,requireTLS:!loopback&&port!==465};
}

/** For Admin, Seller-management and Buyer-management routes: enforce existing admin session. */
export function productionAdminWriteGate(req:NextRequest):Response|null {
  const session=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
  if(!session)return Response.json({message:'Signed admin session required for write'},{status:401});
  return productionPublicWriteGate(req);
}
/** For guest/contact endpoints; callers must still validate body and rate-limit. */
export function productionPublicWriteGate(req:NextRequest):Response|null {
  const origin=req.headers.get('origin');
  if(!origin||origin!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')
   return Response.json({message:'Same-origin write required'},{status:403});
  return null;
}
