/** BULK183 native Users authentication. Original Express controllers are a contract reference, not executed.
 * Local JWT secret is deliberately not the insecure legacy hardcoded key.
 * OTP writes + registration run only against a loopback QA DB and a loopback SMTP sink.
 */
import 'server-only';
import {productionWritesEnabled} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {PoolConnection, RowDataPacket, ResultSetHeader} from 'mysql2/promise';
import {createHash,createHmac,randomBytes,randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {issueLocalAuthToken,localAuthSecret,verifyLocalAuthToken,validLocalAccount} from '@/lib/localAuthToken';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {qaSmtpReady,deliverQaMail,emailTemplate,adminEmail} from '@/lib/localBulk181EnquiriesMail';

export type Action='send-otp'|'verify-otp'|'login'|'send-login-otp'|'verify-login-otp'|'register'|'change-password'|'impersonate-login';
export type Data=Record<string,unknown>;
type SQLValue=string|number|null;
type User=RowDataPacket & {id:number;fname:string;lname:string;email:string;is_seller:number;company_id:number|null;password:string;status:number;is_delete:number;otp:string|null};
export const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export const plain=(value:unknown):value is Data=>typeof value==='object'&&value!==null&&!Array.isArray(value);
export const string=(v:unknown,max=255)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max?v.trim():null;
export const email=(v:unknown)=>{const s=string(v,254)?.toLowerCase();return s&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:null;};
export const id=(v:unknown):number|null=>(typeof v==='number'||typeof v==='string')&&/^[1-9]\d{0,13}$/.test(String(v))&&Number.isSafeInteger(Number(v))?Number(v):null;
export const safeUser=(u:User)=>({id:u.id,fname:u.fname,lname:u.lname,email:u.email,is_seller:Number(u.is_seller)});
const hashSecret=()=>localAuthSecret(process.env.LOCAL_AUTH_JWT_SECRET);
export const sqlRows=async(c:PoolConnection,q:string,a:SQLValue[]=[]):Promise<RowDataPacket[]>=>{const [r]=await c.execute<RowDataPacket[]>(q,a);return r;};
export const sqlWrite=async(c:PoolConnection,q:string,a:SQLValue[]=[]):Promise<ResultSetHeader>=>{const [r]=await c.execute<ResultSetHeader>(q,a);return r;};
export async function body(req:NextRequest):Promise<Data|null>{
 const max=131072;
 if(Number(req.headers.get('content-length')||0)>max||!req.headers.get('content-type')?.toLowerCase().includes('application/json')||!req.body)return null;
 const reader=req.body.getReader();const chunks:Uint8Array[]=[];let length=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;
   length+=value.byteLength;if(length>max){await reader.cancel();return null;}chunks.push(value);
  }
  const b:unknown=JSON.parse(Buffer.concat(chunks.map(x=>Buffer.from(x))).toString('utf8'));
  return plain(b)?b:null;
 }catch{return null;}finally{reader.releaseLock();}
}
export function qaGate(req:NextRequest,{smtp=false,admin=false}:{smtp?:boolean;admin?:boolean}={}):Response|null{
 const name=(process.env.DB_NAME??'').trim(),host=(process.env.DB_HOST??'').trim().toLowerCase();
 if(!productionWritesEnabled()&&(process.env.NODE_ENV==='production'||process.env.BULK183_WRITES_ENABLED!=='1'||!name||process.env.BULK183_QA_DB_ACK!==name||
   !/(?:^|[_-])(qa|test|sandbox)(?:[_-]|$)/i.test(name)||!['localhost','127.0.0.1','::1'].includes(host)))
  return reply({message:'BULK183 mutations disabled outside isolated QA database'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return reply({message:'Same-origin request required'},403);
 if(admin&&!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return reply({message:'Admin session required'},401);
 if(smtp&&!qaSmtpReady())return reply({message:'Local QA SMTP sink is not configured'},503);
 return null;
}
function tokenAccount(row:User,secret:string){
 if(!validLocalAccount({id:row.id,email:row.email,is_seller:Number(row.is_seller)}))throw Error('Invalid account');
 return issueLocalAuthToken({id:row.id,email:row.email,is_seller:Number(row.is_seller)},secret);
}
export async function ownBearer(req:NextRequest):Promise<{user:RowDataPacket;id:number}|null>{
 const raw=req.headers.get('authorization')??'';
 if(!/^Bearer [a-zA-Z0-9._~-]+$/.test(raw))return null;
 const claims=verifyLocalAuthToken(raw.slice(7),hashSecret()??undefined);if(!claims)return null;
 const db=localAccountDatabase();if(!db)return null;
 const [user]=await db.execute<RowDataPacket[]>('SELECT user_id AS id,email,is_seller FROM users WHERE user_id=? AND status=1 AND is_delete=0 LIMIT 1',[claims.id]);
 const account=user[0];if(!account||account.email!==claims.email||Number(account.is_seller)!==claims.is_seller)return null;
 return {user:account,id:claims.id};
}
const rate=new Map<string,{count:number;until:number}>();
function rateCheck(key:string,max=8,seconds=900):boolean{
 const now=Date.now();if(rate.size>5000){for(const[k,v]of rate)if(v.until<now)rate.delete(k);if(rate.size>5000)rate.clear();}
 const current=rate.get(key);if(!current||current.until<now){rate.set(key,{count:1,until:now+seconds*1000});return true;}
 current.count++;return current.count<=max;
}
const purposeHash=(purpose:string,subject:string,otp:string,expires:number,salt:string)=>{
 const secret=hashSecret();if(!secret)throw Error('LOCAL_AUTH_JWT_SECRET not configured');
 return createHmac('sha256',secret).update([purpose,subject,otp,String(expires),salt].join('|')).digest('hex');
};
export function makeOtp(purpose:string,subject:string){const code=String(randomInt(100000,1000000)),expiry=Math.floor(Date.now()/1000)+600,salt=randomBytes(8).toString('hex');
 return {code,stored:`SI1:${expiry}:${salt}:${purposeHash(purpose,subject,code,expiry,salt)}`};}
export function verifyOtp(stored:unknown,purpose:string,subject:string,code:string):boolean{
 if(typeof stored!=='string'||!/^[0-9]{6}$/.test(code))return false;
 const parts=stored.split(':');if(parts.length!==4||parts[0]!=='SI1'||!/^[0-9]{10}$/.test(parts[1])||!/^[0-9a-f]{16}$/.test(parts[2])||!/^[a-f0-9]{64}$/.test(parts[3]))return false;
 const expires=Number(parts[1]);if(expires<Math.floor(Date.now()/1000)||expires>Math.floor(Date.now()/1000)+600)return false;
 const expected=Buffer.from(purposeHash(purpose,subject,code,expires,parts[2]),'hex'),actual=Buffer.from(parts[3],'hex');
 return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
const genericUnavailable=()=>reply({message:'Authentication temporarily unavailable'},503);
const dataFail=()=>reply({message:'Authentication service error'},500);
const getUser=async(c:PoolConnection,field:'email'|'user_id',value:string|number,lock=false):Promise<User|null>=>{
 const rows=await sqlRows(c,`SELECT user_id AS id,fname,lname,email,is_seller,company_id,password,status,is_delete,otp FROM users WHERE ${field}=? AND is_delete=0 LIMIT 1${lock?' FOR UPDATE':''}`,[value]);return (rows[0] as User|undefined)??null;
};
function publicLogin(u:User,secret:string,message:string){return reply({message,token:tokenAccount(u,secret),user:safeUser(u)});}

const signupCookie='si_registration_proof';
const signupLifetimeSeconds=30*60;
const proofDigest=(proof:string)=>createHash('sha256').update(proof).digest('hex');

function setSignupCookie(response:Response,req:NextRequest,value:string,seconds:number){
 const secure=process.env.NODE_ENV==='production'||req.nextUrl.protocol==='https:';
 response.headers.append('Set-Cookie',`${signupCookie}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure?'; Secure':''}`);
 return response;
}

async function login(req:NextRequest):Promise<Response>{
 const secret=hashSecret();if(!secret||!localAccountDatabase())return genericUnavailable();
 const b=await body(req);const e=email(b?.email),pw=b?.password;
 if(!e||typeof pw!=='string'||pw.length<1||pw.length>1024)return reply({message:'Email and password are required'},400);
 if(!rateCheck(`login:${e}`,12))return reply({message:'Too many login attempts'},429);
 const db=localAccountDatabase()!;
 try{
  const [rows]=await db.execute<User[]>('SELECT user_id AS id,fname,lname,email,is_seller,company_id,password,status,is_delete,otp FROM users WHERE email=? AND is_delete=0 LIMIT 1',[e]);
  const u=rows[0],h=typeof u?.password==='string'?u.password.replace(/^\$2y\$/,'$2a$'):'';
  const ok= /^\$2[ab]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(h)&&await bcrypt.compare(pw,h);
  if(!ok)return reply({message:'Invalid credentials'},401);
  if(Number(u.status)!==1)return reply({message:'Your account is not active.'},403);
  return publicLogin(u,secret,'Login successful');
 }catch{return genericUnavailable();}
}
async function signupOtp(req:NextRequest,mode:'send'|'verify'):Promise<Response>{
 const blocked=qaGate(req,{smtp:mode==='send'});if(blocked)return blocked;
 const b=await body(req),e=email(b?.email);if(!e)return reply({error:'Valid email required'},400);
 if(!rateCheck(`signup:${e}`,mode==='send'?4:12,900))return reply({error:'Too many attempts'},429);
 const db=localAccountDatabase();if(!db||!hashSecret())return genericUnavailable();
 let conn:PoolConnection|undefined;
 try{
  conn=await db.getConnection();await conn.beginTransaction();
  const [u]=await sqlRows(conn,'SELECT user_id FROM users WHERE email=? LIMIT 1 FOR UPDATE',[e]);
  if(u){await conn.rollback();return reply({error:'Email already taken'},400);}
  const rows=await sqlRows(conn,'SELECT email_verify_id AS id,otp,is_verify,updated_at FROM email_verifies WHERE email=? FOR UPDATE',[e]);
  if(rows.length>1){await conn.rollback();return reply({error:'Duplicate verification records; administrator intervention required'},409);}
  const found=rows[0];
  if(mode==='send'){
   const {code,stored}=makeOtp('signup',e);let otpId:number;
   if(found){await sqlWrite(conn,'UPDATE email_verifies SET otp=?,is_verify=0,updated_at=NOW() WHERE email_verify_id=?',[stored,Number(found.id)]);otpId=Number(found.id);}
   else {const r=await sqlWrite(conn,'INSERT INTO email_verifies(uuid,email,otp,is_verify,created_at,updated_at) VALUES (?,?,?,0,NOW(),NOW())',[randomUUID(),e,stored]);otpId=r.insertId;}
   const msg=await emailTemplate(conn,99,{OTP:code,USER_OTP:code,USER_FNAME:'User'},'Email verification OTP');
   await deliverQaMail({to:e,subject:msg.subject,html:msg.html});
   await conn.commit();return reply({message:'OTP sent successfully',user_id:otpId});
  }
  const otp=b?.otp,uid=id(b?.user_id);if(!uid||typeof otp!=='string'){await conn.rollback();return reply({error:'Verification data not found'},400);}
  if(!found||Number(found.id)!==uid||Number(found.is_verify)!==0||!verifyOtp(found.otp,'signup',e,otp)){
   await conn.rollback();return reply({error:'Invalid OTP or verification data not found'},400);
  }
  const proof=randomBytes(32).toString('base64url');
  const result=await sqlWrite(conn,'UPDATE email_verifies SET is_verify=1,otp=?,updated_at=NOW() WHERE email_verify_id=? AND otp=? AND is_verify=0',[proofDigest(proof),uid,String(found.otp)]);
  if(result.affectedRows!==1){await conn.rollback();return reply({error:'OTP already used'},409);}
  await conn.commit();
  return setSignupCookie(reply({message:'Email verified successfully!'}),req,proof,signupLifetimeSeconds);
 }catch(err){if(conn)try{await conn.rollback();}catch{}console.error('BULK183 signup OTP error',err instanceof Error?err.message:'unknown');return dataFail();}finally{conn?.release();}
}
async function loginOtp(req:NextRequest,mode:'send'|'verify'):Promise<Response>{
 const blocked=qaGate(req,{smtp:mode==='send'});if(blocked)return blocked;
 const b=await body(req);if(!b)return reply({message:'Invalid JSON body'},400);
 if(!hashSecret()||!localAccountDatabase())return genericUnavailable();
 let conn:PoolConnection|undefined;
 try{
  const db=localAccountDatabase()!;conn=await db.getConnection();await conn.beginTransaction();
  if(mode==='send'){
   const e=email(b.email);if(!e){await conn.rollback();return reply({message:'Email is required'},400);}
   if(!rateCheck(`loginOtp:${e}`,4))return reply({message:'Too many OTP requests'},429);
   const u=await getUser(conn,'email',e,true);
   if(!u){await conn.rollback();return reply({message:'User not found'},404);}
   if(Number(u.status)!==1){await conn.rollback();return reply({message:'Your account is not active.'},400);}
   const {code,stored}=makeOtp('login',String(u.id));
   await sqlWrite(conn,'UPDATE users SET otp=?,updated_at=NOW() WHERE user_id=?',[stored,u.id]);
   const tpl=await emailTemplate(conn,87,{USER_FNAME:`${u.fname} ${u.lname}`.trim(),OTP:code,USER_OTP:code},'Login OTP');
   await deliverQaMail({to:e,subject:tpl.subject,html:tpl.html});
   await conn.commit();return reply({success:1,message:'OTP sent successfully',user:safeUser(u),userId:Buffer.from(String(u.id)).toString('base64')});
  }
  const encoded=b.userId,code=b.otp;
  if(typeof encoded!=='string'||typeof code!=='string'||!encoded||!code){await conn.rollback();return reply({message:'User ID and OTP are required'},400);}
  if(encoded.length>36||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)){await conn.rollback();return reply({message:'Invalid user ID format'},400);}
  const decoded=Buffer.from(encoded,'base64').toString('ascii');const uid=id(decoded);
  if(!uid||Buffer.from(String(uid)).toString('base64')!==encoded){await conn.rollback();return reply({message:'Invalid user ID format'},400);}
  if(!rateCheck(`verifyOtp:${uid}`,12)){await conn.rollback();return reply({message:'Too many OTP attempts'},429);}
  const u=await getUser(conn,'user_id',uid,true);
  if(!u){await conn.rollback();return reply({message:'User not found'},404);}
  if(Number(u.status)!==1||!verifyOtp(u.otp,'login',String(uid),code)){
   await conn.rollback();return reply({message:'Invalid OTP or OTP has expired'},400);
  }
  const result=await sqlWrite(conn,'UPDATE users SET otp=NULL,updated_at=NOW() WHERE user_id=? AND otp=?',[uid,u.otp]);
  if(result.affectedRows!==1){await conn.rollback();return reply({message:'OTP already used'},409);}
  await conn.commit();return publicLogin(u,hashSecret()!,'OTP verified successfully');
 }catch(err){if(conn)try{await conn.rollback();}catch{}console.error('BULK183 login OTP error',err instanceof Error?err.message:'unknown');return dataFail();}finally{conn?.release();}
}

function slugName(name:string){return name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)||'company';}
function requiredFields(b:Data){
 const fields:Record<string,string>={fname:'First name is required',lname:'Last name is required',mobile:'Mobile number is required',email:'Email is required',category:'Category is required',elcina_member:'Elcina membership field is required',cname:'Company name is required',country:'Country is required',state:'State is required',city:'City is required',address:'Address is required',pinCode:'PIN code is required'};
 const errors:Record<string,string>={};for(const [k,m] of Object.entries(fields)){if(b[k]===undefined||b[k]===null||b[k]==='')errors[k]=m;}return errors;
}
async function register(req:NextRequest):Promise<Response>{
 const blocked=qaGate(req,{smtp:true});if(blocked)return blocked;
 const b=await body(req);if(!b)return reply({success:false,errors:{general:'Invalid JSON request'}},400);
 const errors=requiredFields(b),e=email(b.email),role=Number(b.category),name=string(b.cname,200);
 if(!e)errors.email='Valid email required';if(![0,1].includes(role))errors.category='Category must be buyer or seller';
 if(!name)errors.cname='Company name is required';
 for(const k of ['fname','lname','mobile','country','state','city','address','pinCode'])if(!string(b[k],k==='address'?2000:255))errors[k]=`${k} is required`;
 if(Object.keys(errors).length)return reply({success:false,errors},400);
 const db=localAccountDatabase(),secret=hashSecret();if(!db||!secret)return genericUnavailable();
 const proof=req.cookies.get(signupCookie)?.value;
 const verifyAgain=()=>reply({success:false,message:'Please verify your email again before registering.'},400);
 if(!proof||!/^[\w-]{43}$/.test(proof))return verifyAgain();
 let conn:PoolConnection|undefined;
 try{
  conn=await db.getConnection();await conn.beginTransaction();
  const verified=await sqlRows(conn,`SELECT email_verify_id AS id,is_verify,otp,
    updated_at BETWEEN TIMESTAMPADD(SECOND,-?,NOW()) AND NOW() AS fresh
    FROM email_verifies WHERE email=? FOR UPDATE`,[signupLifetimeSeconds,e!]);
  const record=verified[0];
  if(verified.length!==1||Number(record.is_verify)!==1||!Number(record.fresh)||
     !/^[0-9a-f]{64}$/.test(String(record.otp))||
     !timingSafeEqual(Buffer.from(String(record.otp),'hex'),Buffer.from(proofDigest(proof),'hex'))){
   await conn.rollback();return verifyAgain();
  }
  if((await sqlRows(conn,'SELECT user_id FROM users WHERE email=? FOR UPDATE',[e!])).length){await conn.rollback();return reply({success:false,errors:{email:'Email already registered'}},400);}
  let slug=slugName(name!);for(let attempt=0;attempt<12;attempt++){
   const exists=await sqlRows(conn,'SELECT company_id FROM company_info WHERE organization_slug=? LIMIT 1',[slug]);if(!exists.length)break;
   slug=slugName(name!).slice(0,60)+'-'+randomBytes(4).toString('hex');if(attempt===11)throw Error('Unable to allocate company slug');
  }
  const hashed=await bcrypt.hash(randomBytes(32).toString('base64url'),10);
  const company=await sqlWrite(conn,`INSERT INTO company_info(uuid,organization_name,organization_slug,company_email,company_website,company_location,membership_plan,company_logo,user_category,is_delete,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,0,NOW(),NOW())`,[randomUUID(),name!,slug,e!,string(b.website,255),string(b.address,2000),role===1?String(b.elcina_member):null,id(b.logo_id),role===0?String(b.user_category??''):null]);
  // Static allowlisted column names; every value is bound. Avoid hand-counted VALUES placeholders.
  const userRecord:Record<string,SQLValue>={
   company_id:company.insertId,fname:string(b.fname)!,lname:string(b.lname)!,mobile:string(b.mobile,30)!,
   alternate_number:string(b.alternate_number,30),country_code:string(b.country_code,20),email:e!,
   password:hashed,real_password:'',is_approve:0,is_new:1,is_profile:1,is_trading:Number(b.is_trading)||0,
   member_role:1,is_email_verify:1,file_id:id(b.logo_id)||0,elcina_member:Number.isInteger(Number(b.elcina_member))?Number(b.elcina_member):2,
   is_seller:role,country:String(b.country),state:String(b.state),city:String(b.city),address:string(b.address,2000)!,
   zipcode:string(b.pinCode,25)!,website:string(b.website,255)||'',products:string(b.products,20000)||'',
   is_complete:role===0?1:0,status:1,user_company:name!,step:1,mode:0,remember_token:'',
   payment_status:0,featured_company:0,is_intrest:0,request_admin:0,is_delete:0,
   created_at:new Date().toISOString().slice(0,19).replace('T',' '),updated_at:new Date().toISOString().slice(0,19).replace('T',' '),
  };
  const userColumns=Object.keys(userRecord);
  const user=await sqlWrite(conn,`INSERT INTO users(${userColumns.join(',')}) VALUES (${userColumns.map(()=>'?').join(',')})`,Object.values(userRecord));
  if(role===1){const planId=Number(b.elcina_member)===0?5:Number(b.elcina_member);
   const plan=(await sqlRows(conn,'SELECT membership_plan_id,user,category,product,expire_days FROM membership_plans WHERE membership_plan_id=? AND is_delete=0 LIMIT 1',[planId]))[0];
   if(plan){const start=new Date(),end=new Date();end.setDate(start.getDate()+Math.min(3650,Math.max(1,Number(plan.expire_days)||30)));
    const fmt=(d:Date)=>d.toISOString().slice(0,10);
    await sqlWrite(conn,`INSERT INTO membership_details(uuid,company_id,plan_id,user,used_user,remaining_user,category,used_category,remaining_category,product,used_product,remaining_product,start_date,end_date,created_at,updated_at)
       VALUES (?,?,?,?,0,?,?,0,?,?,0,?,?,?,NOW(),NOW())`,[randomUUID(),company.insertId,planId,Number(plan.user)||0,Number(plan.user)||0,Number(plan.category)||0,Number(plan.category)||0,Number(plan.product)||0,Number(plan.product)||0,fmt(start),fmt(end)]);
   }
  }
  const fullName=`${string(b.fname)!} ${string(b.lname)!}`;
  const admin=await adminEmail(conn);
  const adminMessage=await emailTemplate(conn,6,{ADMIN_NAME:'Admin',USER_FNAME:fullName,USER_EMAIL:e!,USER_TYPE:role===1?'Seller':'Buyer',USER_MOBILE:string(b.mobile)!},'New registration');
  const memberMessage=await emailTemplate(conn,58,{USER_NAME:fullName,USER_EMAIL:e!,USER_PASSWORD:'Use email OTP to sign in.'},'Welcome');
  const account=await getUser(conn,'user_id',user.insertId);
  if(!account||Number(account.status)!==1)throw Error('Registered account unavailable');
  const session={success:true,message:'Registration successful',user_id:user.insertId,company_id:company.insertId,
   token:tokenAccount(account,secret),user:safeUser(account)};
  const consumed=await sqlWrite(conn,'UPDATE email_verifies SET is_verify=2,otp=?,updated_at=NOW() WHERE email_verify_id=? AND is_verify=1 AND otp=?',['',Number(record.id),record.otp]);
  if(consumed.affectedRows!==1)throw Error('Registration verification could not be consumed');
  await conn.commit();
  conn.release();conn=undefined;
  const deliveries=await Promise.allSettled([
   deliverQaMail({to:admin,subject:adminMessage.subject,html:adminMessage.html}),
   deliverQaMail({to:e!,subject:memberMessage.subject,html:memberMessage.html}),
  ]);
  const delivered=deliveries.every(result=>result.status==='fulfilled');
  if(!delivered)console.error('Registration committed with incomplete notification delivery');
  return setSignupCookie(reply({...session,notifications_delivered:delivered}),req,'',0);
 }catch(err){if(conn)try{await conn.rollback();}catch{}console.error('BULK183 QA registration failed',err instanceof Error?err.message:'unknown');return reply({success:false,errors:{general:'Registration failed. Please try again later.'}},500);}finally{conn?.release();}
}

async function changePassword(req:NextRequest):Promise<Response>{
 const blocked=qaGate(req);if(blocked)return blocked;
 const actor=await ownBearer(req);if(!actor)return reply({message:'Unauthorized: No valid token provided'},401);
 const b=await body(req),old=b?.oldPassword,next=b?.newPassword,confirm=b?.confirmPassword;
 if(typeof old!=='string'||typeof next!=='string'||typeof confirm!=='string'||!old||!next)return reply({message:'All fields are required.'},400);
 if(next!==confirm)return reply({message:'New password and confirm password do not match.'},400);
 if(next.length<8||next.length>1024)return reply({message:'New password must be 8–1024 characters.'},400);
 const db=localAccountDatabase();if(!db)return genericUnavailable();let conn:PoolConnection|undefined;
 try{conn=await db.getConnection();await conn.beginTransaction();const u=await getUser(conn,'user_id',actor.id,true);
  if(!u){await conn.rollback();return reply({message:'User not found.'},404);}
  const oldHash=typeof u.password==='string'?u.password.replace(/^\$2y\$/,'$2a$'):'';
  if(!/^\$2[ab]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(oldHash)||!await bcrypt.compare(old,oldHash)){
   await conn.rollback();return reply({message:'Old password is incorrect.'},401);
  }
  const hashed=await bcrypt.hash(next,10);
  const changed=await sqlWrite(conn,'UPDATE users SET password=?,real_password=?,updated_at=NOW() WHERE user_id=?',[hashed,'',actor.id]);
  if(changed.affectedRows!==1)throw Error('Password update affected an unexpected number of rows');
  await conn.commit();return reply({message:'Password changed successfully.'});
 }catch(err){if(conn)try{await conn.rollback();}catch{}console.error('BULK183 password change',err instanceof Error?err.message:'unknown');return dataFail();}finally{conn?.release();}
}
async function impersonate(req:NextRequest):Promise<Response>{
 const blocked=qaGate(req,{admin:true});if(blocked)return blocked;
 if(process.env.BULK183_IMPERSONATION_ENABLED!=='1')return reply({message:'Impersonation disabled'},403);
 const b=await body(req),uid=id(b?.userId);if(!uid)return reply({message:'UserId is required'},400);
 const db=localAccountDatabase(),secret=hashSecret();if(!db||!secret)return genericUnavailable();
 try{const [rows]=await db.execute<User[]>('SELECT user_id AS id,fname,lname,email,is_seller,company_id,password,status,is_delete,otp FROM users WHERE user_id=? AND is_delete=0 LIMIT 1',[uid]);
  const u=rows[0];if(!u)return reply({message:'User not found'},404);if(Number(u.status)!==1)return reply({message:'Account inactive'},403);
  const now=Math.floor(Date.now()/1000),header=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url');
  const payload=Buffer.from(JSON.stringify({id:u.id,email:u.email,is_seller:Number(u.is_seller),fname:u.fname,lname:u.lname,impersonated:true,iss:'sourceindia-next',aud:'sourceindia-account',iat:now,exp:now+3600})).toString('base64url');
  const input=`${header}.${payload}`,mac=createHmac('sha256',secret).update(input).digest('base64url');
  return reply({message:'Impersonation token generated',token:`${input}.${mac}`});
 }catch{return dataFail();}
}
export async function bulk183UsersPost(req:NextRequest,action:Action):Promise<Response>{
 switch(action){
  case 'login':return login(req);
  case 'send-otp':return signupOtp(req,'send');
  case 'verify-otp':return signupOtp(req,'verify');
  case 'send-login-otp':return loginOtp(req,'send');
  case 'verify-login-otp':return loginOtp(req,'verify');
  case 'register':return register(req);
  case 'change-password':return changePassword(req);
  case 'impersonate-login':return impersonate(req);
 }
}
