/** BULK196: native /v2/api/admin login and guarded password change.
 * Legacy adminAuthController contract; stronger secret and isolated-QA write checks.
 * Never alters the browser's existing /api/admin-session handler.
 */
import 'server-only';
import {createHmac, timingSafeEqual} from 'node:crypto';
import {compare, hash} from 'bcryptjs';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

type AdminRow=RowDataPacket&{id:number;name:string;email:string;role:number;password:string};
type JwtBody={id:number;email:string;role:number;iat:number;exp:number;iss:string};
const hdr={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const reply=(message:string,status:number)=>Response.json({message},{status,headers:hdr});
const normalize=(x:string)=>x.replace(/^\$2y\$/,'$2a$');
const secret=()=>{const v=process.env.JWT_SECRET?.trim();return v&&Buffer.byteLength(v)>=32?v:null;};
function signJwt(admin:AdminRow,s:string){
 const now=Math.floor(Date.now()/1000);
 const head=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url');
 const body=Buffer.from(JSON.stringify({id:admin.id,email:admin.email,role:admin.role,iat:now,exp:now+3600,iss:'sourceindia-next-native'} satisfies JwtBody)).toString('base64url');
 const data=head+'.'+body;
 return data+'.'+createHmac('sha256',s).update(data).digest('base64url');
}
function verifyJwt(req:Request,s:string):JwtBody|null{
 const token=req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
 if(!token||token.length>6000)return null;
 const parts=token.split('.');if(parts.length!==3)return null;
 try{
  const [header,body,mac]=parts;
  const h=JSON.parse(Buffer.from(header,'base64url').toString('utf8')) as {alg?:string;typ?:string};
  if(h.alg!=='HS256'||h.typ!=='JWT')return null;
  const expected=createHmac('sha256',s).update(header+'.'+body).digest();
  const actual=Buffer.from(mac,'base64url');
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;
  const value=JSON.parse(Buffer.from(body,'base64url').toString('utf8')) as Partial<JwtBody>;
  if(value.iss!=='sourceindia-next-native'||!Number.isSafeInteger(value.id)||Number(value.id)<=0||
   typeof value.email!=='string'||typeof value.role!=='number'||!Number.isSafeInteger(value.exp)||
   Number(value.exp)<=Math.floor(Date.now()/1000))return null;
  return value as JwtBody;
 }catch{return null;}
}
function validOrigin(req:Request){
 try{
  const origin=req.headers.get('origin');if(!origin)return false;
  const a=new URL(origin),b=new URL(req.url);
  return a.origin===b.origin&&req.headers.get('sec-fetch-site')!=='cross-site';
 }catch{return false;}
}
function qaWriteAllowed(req:Request){
 const env=process.env;
 if(env.NODE_ENV==='production'||env.BULK196_QA_ADMIN_WRITES!=='1'||!validOrigin(req))return false;
 const dbName=env.DB_NAME??'',host=(env.DB_HOST??'').toLowerCase();
 return /(?:^|[_-])(qa|test|sandbox)(?:$|[_-])/i.test(dbName)&&['localhost','127.0.0.1','::1'].includes(host);
}
async function payload(req:Request,max=8192):Promise<Record<string,unknown>|null>{
 if(Number(req.headers.get('content-length')||0)>max)return null;
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return null;
 const txt=await req.text().catch(()=>null);if(txt===null||Buffer.byteLength(txt)>max)return null;
 try{const v=JSON.parse(txt) as unknown;return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;}catch{return null;}
}
export async function bulk196AdminLogin(req:Request):Promise<Response>{
 const s=secret(),db=localAccountDatabase();
 if(!s||!db)return reply('Local admin authentication not configured.',503);
 const body=await payload(req);if(!body)return reply('Invalid login request.',400);
 const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
 const password=typeof body.password==='string'?body.password:'';
 if(!/^\S+@\S+\.\S+$/.test(email)||email.length>254||!password||password.length>1024)return reply('Invalid email or password.',401);
 try{
  const [rows]=await db.execute<AdminRow[]>(
   'SELECT admin_id AS id,name,email,role,password FROM admins WHERE email=? LIMIT 1',[email]);
  const admin=rows[0];
  if(!admin||typeof admin.password!=='string'||!await compare(password,normalize(admin.password)))return reply('Invalid email or password.',401);
  const token=signJwt(admin,s);
  return Response.json({message:'Login successful.',token,admin:{id:admin.id,name:admin.name,email:admin.email,role:admin.role}},{headers:hdr});
 }catch{return reply('Admin login temporarily unavailable.',503);}
}
export async function bulk196AdminChangePassword(req:Request):Promise<Response>{
 const s=secret();if(!s)return reply('Local admin authentication not configured.',503);
 const account=verifyJwt(req,s);if(!account)return reply('Access token missing or invalid.',401);
 if(!qaWriteAllowed(req))return reply('Isolated QA admin password changes only.',403);
 const body=await payload(req);if(!body)return reply('Invalid JSON request.',400);
 const oldPassword=typeof body.oldPassword==='string'?body.oldPassword:'';
 const newPassword=typeof body.newPassword==='string'?body.newPassword:'';
 const confirmPassword=typeof body.confirmPassword==='string'?body.confirmPassword:'';
 if(!oldPassword||!newPassword||!confirmPassword)return reply('All fields are required.',400);
 if(newPassword!==confirmPassword)return reply('New password and confirm password do not match.',400);
 if(newPassword.length<12||newPassword.length>128||newPassword===oldPassword)return reply('Use a different password with at least 12 characters.',400);
 const db=localAccountDatabase();if(!db)return reply('Local database not configured.',503);
 let connection;
 try{
  connection=await db.getConnection();await connection.beginTransaction();
  const [rows]=await connection.execute<AdminRow[]>(
   'SELECT admin_id AS id,name,email,role,password FROM admins WHERE admin_id=? AND email=? LIMIT 1 FOR UPDATE',
   [account.id,account.email]);
  const admin=rows[0];if(!admin){await connection.rollback();return reply('User not found.',404);}
  if(!await compare(oldPassword,normalize(admin.password))){await connection.rollback();return reply('Old password is incorrect.',401);}
  await connection.execute('UPDATE admins SET password=?,updated_at=NOW() WHERE admin_id=?',
   [await hash(newPassword,10),account.id]);
  await connection.commit();return Response.json({message:'Password changed successfully.'},{headers:hdr});
 }catch{if(connection)await connection.rollback().catch(()=>{});return reply('Admin password update unavailable.',503);}finally{connection?.release();}
}
