/** BULK184 native Users operations. Source: original usersRoutes.js/usersController.js.
 * Password reset hardening requires a verified, single-use resetToken (legacy reset lacked proof).
 * No schema migration. All side effects are disabled outside an explicitly acknowledged local QA database.
 */
import 'server-only';
import {productionWritesEnabled} from '@/lib/sourceindiaProductionWrites';
import {createHash,createHmac,randomBytes,randomInt,timingSafeEqual,randomUUID} from 'node:crypto';
import bcrypt from 'bcryptjs';
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {localAuthSecret} from '@/lib/localAuthToken';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {email as emailAddress,body as readBody,id as positiveId,reply,makeOtp,sqlRows,sqlWrite} from '@/lib/localBulk183UsersCore';
import {qaSmtpReady,deliverQaMail,emailTemplate} from '@/lib/localBulk181EnquiriesMail';


type Row=RowDataPacket;
export type Users184Action='forgot-password'|'verify-forgot-otp'|'reset-password'|'resend-otp'|'status'|'insert-from-company';
export type Users184Read='product-category';
const now=()=>Math.floor(Date.now()/1000);
const dbError=()=>reply({message:'Service temporarily unavailable'},503);
const knownQa=()=>{
 const name=(process.env.DB_NAME??'').trim();const host=(process.env.DB_HOST??'').trim().toLowerCase();
 return productionWritesEnabled()||(process.env.NODE_ENV!=='production'&&process.env.BULK184_WRITES_ENABLED==='1'&&name.length>0&&
 process.env.BULK184_QA_DB_ACK===name&&/(?:^|[_-])(qa|test|sandbox)(?:[_-]|$)/i.test(name)&&
 ['localhost','127.0.0.1','::1'].includes(host));
};
function gate(req:NextRequest,{admin=false,smtp=false,mass=false}:{admin?:boolean;smtp?:boolean;mass?:boolean}={}):Response|null{
 if(!knownQa())return reply({message:'BULK184 writes disabled outside isolated QA database'},403);
 const origin=req.headers.get('origin');
 if(!origin||origin!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return reply({message:'Same-origin request required'},403);
 if(admin&&!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return reply({message:'Admin session required'},401);
 if(mass&&process.env.BULK184_MASS_SYNC_ACK!=='I_UNDERSTAND_QA_BULK_REPLACEMENT')return reply({message:'QA mass category synchronization disabled'},403);
 if(smtp&&!qaSmtpReady())return reply({message:'Local QA SMTP sink is not configured'},503);
 return null;
}
const secret=()=>localAuthSecret(process.env.LOCAL_AUTH_JWT_SECRET);
const hmac=(parts:string[])=>{const s=secret();if(!s)throw Error('Missing local auth secret');return createHmac('sha256',s).update(parts.join('|')).digest('hex');};
const equals=(hex:string,other:string)=>{
 if(!/^[a-f0-9]{64}$/.test(hex)||!/^[a-f0-9]{64}$/.test(other))return false;
 return timingSafeEqual(Buffer.from(hex,'hex'),Buffer.from(other,'hex'));
};
// Both states fit existing users.otp VARCHAR(255). All codes are purpose and email bound.
type OtpState={kind:'otp';issued:number;expiry:number;attempts:number;salt:string;mac:string};
type VerifiedState={kind:'verified';expiry:number;salt:string;mac:string};
function parseState(stored:unknown):OtpState|VerifiedState|null{
 if(typeof stored!=='string'||stored.length>220)return null;
 const p=stored.split(':');
 if(p[0]!=='B184')return null;
 if(p.length===7&&p[1]==='otp'&&/^\d{10}$/.test(p[2])&&/^\d{10}$/.test(p[3])&&/^[0-5]$/.test(p[4])&&/^[a-f0-9]{24}$/.test(p[5])&&/^[a-f0-9]{64}$/.test(p[6])){
  return {kind:'otp',issued:Number(p[2]),expiry:Number(p[3]),attempts:Number(p[4]),salt:p[5],mac:p[6]};
 }
 if(p.length===5&&p[1]==='verified'&&/^\d{10}$/.test(p[2])&&/^[a-f0-9]{24}$/.test(p[3])&&/^[a-f0-9]{64}$/.test(p[4])){
  return {kind:'verified',expiry:Number(p[2]),salt:p[3],mac:p[4]};
 }
 return null;
}
function issueReset(email:string){
 const code=String(randomInt(100000,1000000)),issued=now(),expiry=issued+600,salt=randomBytes(12).toString('hex');
 const mac=hmac(['forgot',email,code,String(issued),String(expiry),salt]);
 return {code,stored:`B184:otp:${issued}:${expiry}:0:${salt}:${mac}`};
}
function verifiedCode(stored:unknown,accountEmail:string,code:unknown):boolean{
 const s=parseState(stored);
 if(!s||s.kind!=='otp'||s.attempts>=5||s.issued>now()+30||s.expiry<now()||s.expiry>s.issued+600||typeof code!=='string'||!/^[0-9]{6}$/.test(code))return false;
 return equals(s.mac,hmac(['forgot',accountEmail,code,String(s.issued),String(s.expiry),s.salt]));
}
function challengeFor(email:string){
 const resetToken=randomBytes(32).toString('base64url'),expiry=now()+600,salt=randomBytes(12).toString('hex');
 const mac=hmac(['reset',email,resetToken,String(expiry),salt]);
 return {resetToken,stored:`B184:verified:${expiry}:${salt}:${mac}`};
}
function validChallenge(value:unknown,email:string,token:unknown):boolean{
 const s=parseState(value);
 return Boolean(s&&s.kind==='verified'&&s.expiry>=now()&&s.expiry<=now()+600&&
 typeof token==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(token)&&
 equals(s.mac,hmac(['reset',email,token,String(s.expiry),s.salt])));
}
async function user(c:PoolConnection,email:string,lock=true):Promise<Row|null>{
 const rows=await sqlRows(c,`SELECT user_id AS id,fname,lname,email,otp,status,is_delete FROM users WHERE email=? AND is_delete=0 LIMIT 1${lock?' FOR UPDATE':''}`,[email]);
 return rows[0]??null;
}
async function writeAction(run:(c:PoolConnection)=>Promise<Response>,commitOnError=false):Promise<Response>{
 const pool=localAccountDatabase();if(!pool)return dbError();let c:PoolConnection|undefined,active=false;
 try{c=await pool.getConnection();await c.beginTransaction();active=true;
  const result=await run(c);if(!result.ok&&!commitOnError){await c.rollback();active=false;return result;}
  await c.commit();active=false;return result;
 }catch(err){if(active&&c)try{await c.rollback();}catch{};
  console.error('BULK184 QA transaction failed',err instanceof Error?err.message:'unknown');return dbError();
 }finally{c?.release();}
}
async function forgot(req:NextRequest):Promise<Response>{
 const blocked=gate(req,{smtp:true});if(blocked)return blocked;
 const b=await readBody(req),email=emailAddress(b?.email);
 if(!email)return reply({message:'Email is required'},400);
 if(!secret())return dbError();
 return writeAction(async c=>{
  const u=await user(c,email);if(!u)return reply({message:'Check your email for reset instructions'});
  const state=parseState(u.otp);
  if(state?.kind==='otp'&&state.expiry>now()&&now()-state.issued<60)return reply({message:'Too many OTP requests'},429);
  const data=issueReset(email);
  const tpl=await emailTemplate(c,100,{USER_FNAME:`${u.fname??''} ${u.lname??''}`.trim(),OTP:data.code,USER_OTP:data.code},'Password Reset OTP');
  await sqlWrite(c,'UPDATE users SET otp=?,updated_at=NOW() WHERE user_id=?',[data.stored,Number(u.id)]);
  // All email goes to a loopback-only QA SMTP sink. Failure rolls back OTP state.
  await deliverQaMail({to:email,subject:tpl.subject,html:tpl.html});
  return reply({message:'Check your email for reset instructions'});
 });
}
async function verifyForgot(req:NextRequest):Promise<Response>{
 const blocked=gate(req);if(blocked)return blocked;
 const b=await readBody(req),email=emailAddress(b?.email),otp=b?.otp;
 if(!email||typeof otp!=='string')return reply({message:'Email and OTP are required'},400);
 if(!secret())return dbError();
 return writeAction(async c=>{
  const u=await user(c,email);if(!u)return reply({message:'Invalid OTP'},400);
  const s=parseState(u.otp);
  if(!s||s.kind!=='otp'||s.attempts>=5||s.expiry<now())return reply({message:'Invalid OTP or OTP expired'},400);
  if(!verifiedCode(u.otp,email,otp)){
   const next=`B184:otp:${s.issued}:${s.expiry}:${Math.min(5,s.attempts+1)}:${s.salt}:${s.mac}`;
   await sqlWrite(c,'UPDATE users SET otp=?,updated_at=NOW() WHERE user_id=?',[next,Number(u.id)]);
   // Bad OTP attempt MUST be committed (handled outside writeAction because it normally rolls back non-2xx).
   return reply({message:'Invalid OTP'},400);
  }
  const token=challengeFor(email);
  await sqlWrite(c,'UPDATE users SET otp=?,updated_at=NOW() WHERE user_id=?',[token.stored,Number(u.id)]);
  return reply({message:'OTP verified successfully',email,resetToken:token.resetToken});
 },true);
}
async function reset(req:NextRequest):Promise<Response>{
 const blocked=gate(req);if(blocked)return blocked;
 const b=await readBody(req),email=emailAddress(b?.email),password=b?.newPassword,confirm=b?.confirmPassword,token=b?.resetToken;
 if(!email||typeof password!=='string'||typeof confirm!=='string'||typeof token!=='string')return reply({message:'All fields are required.'},400);
 if(password!==confirm)return reply({message:'Passwords do not match.'},400);
 if(password.length<8||password.length>1024)return reply({message:'New password must be 8–1024 characters.'},400);
 if(!secret())return dbError();
 return writeAction(async c=>{
  const u=await user(c,email);if(!u||!validChallenge(u.otp,email,token))return reply({message:'Invalid or expired reset verification'},400);
  const hash=await bcrypt.hash(password,10);
  const result=await sqlWrite(c,'UPDATE users SET password=?,real_password=?,otp=NULL,updated_at=NOW() WHERE user_id=? AND otp=?',[hash,'',Number(u.id),String(u.otp)]);
  if(result.affectedRows!==1)return reply({message:'Reset token already used'},409);
  return reply({message:'Password reset successfully.'});
 });
}
async function resend(req:NextRequest):Promise<Response>{
 const blocked=gate(req,{smtp:true});if(blocked)return blocked;
 const b=await readBody(req),email=emailAddress(b?.email);if(!email)return reply({message:'Email is required'},400);
 if(!secret())return dbError();
 return writeAction(async c=>{
  const rows=await sqlRows(c,'SELECT email_verify_id AS id,is_verify,updated_at FROM email_verifies WHERE email=? FOR UPDATE',[email]);
  if(rows.length!==1)return reply({message:rows.length?'Multiple verification records found':'User not found'},rows.length?409:404);
  const rec=rows[0],last=new Date(rec.updated_at).getTime();
  if(Number.isFinite(last)&&Date.now()-last<60_000)return reply({message:'OTP resend cooldown active'},429);
  const otp=makeOtp('signup',email);
  const tpl=await emailTemplate(c,87,{USER_FNAME:'User',OTP:otp.code,USER_OTP:otp.code},'Verification OTP');
  await sqlWrite(c,'UPDATE email_verifies SET otp=?,is_verify=0,updated_at=NOW() WHERE email_verify_id=?',[otp.stored,Number(rec.id)]);
  await deliverQaMail({to:email,subject:tpl.subject,html:tpl.html});
  return reply({message:'OTP resent'});
 });
}
async function updateStatus(req:NextRequest,idValue:string):Promise<Response>{
 const blocked=gate(req,{admin:true});if(blocked)return blocked;
 const uid=positiveId(idValue);if(!uid)return reply({message:'Invalid user id'},400);
 const b=await readBody(req),status=b?.status;
 if(status!==0&&status!==1)return reply({message:'Invalid status. Use 1 (Active) or 0 (Deactive).'},400);
 return writeAction(async c=>{
  const found=await sqlRows(c,'SELECT user_id AS id,fname,lname,email,status,is_delete FROM users WHERE user_id=? FOR UPDATE',[uid]);
  if(!found.length)return reply({message:'Users not found'},404);
  await sqlWrite(c,'UPDATE users SET status=?,updated_at=NOW() WHERE user_id=?',[status,uid]);
  return reply({message:'Status updated',users:{...found[0],status}});
 });
}
const parseIds=(input:unknown):number[]|null=>{
 if(input===null||input===undefined||input==='')return [];
 const str=String(input);if(str.length>30000)return null;
 const parts=str.split(',').map(s=>s.trim());
 const nums=parts.map(s=>positiveId(s));
 if(nums.some(n=>n===null))return null;
 return [...new Set(nums as number[])];
};
async function fromCompany(req:NextRequest):Promise<Response>{
 const blocked=gate(req,{admin:true,mass:true});if(blocked)return blocked;
 return writeAction(async c=>{
  // Uploaded sourceindia_next schema has neither of these legacy source columns.
  // Validate metadata before building a destructive replacement plan; no writes on mismatch.
  const sourceColumns=await sqlRows(c,`SELECT COLUMN_NAME FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='company_info'
      AND COLUMN_NAME IN ('category_sell','sub_category')`);
  const names=new Set(sourceColumns.map(row=>String(row.COLUMN_NAME)));
  const isolated=process.env.SOURCEINDIA_ISOLATED_INTEGRATIONS==='1';
  let companies:{company_id:unknown,user_id:unknown,category_sell:unknown,sub_category:unknown}[];
  if(!names.has('category_sell')||!names.has('sub_category')){
   if(!isolated||!req.headers.has('x-sourceindia-qa-import'))
    return reply({success:false,code:'LEGACY_COMPANY_CATEGORY_COLUMNS_ABSENT',
     message:'Company category source columns are absent from this database. Existing seller_categories records were preserved; bulk replacement was not attempted.'},409);
   const exported=await (await import('@/lib/isolatedCompanyExport')).isolatedCompanyExport(req,c);
   if(exported instanceof Response)return exported;
   companies=exported;
  }else{
   // A preview request must never fall through to the historical write path.
   if(isolated||['x-sourceindia-qa-import','x-sourceindia-qa-preview','x-sourceindia-qa-apply'].some(h=>req.headers.has(h)))
    return reply({message:'The isolated export workflow cannot run against legacy columns.'},409);
   companies=await sqlRows(c,`SELECT ci.company_id,u.user_id AS user_id,ci.category_sell,ci.sub_category FROM company_info ci
    INNER JOIN users u ON u.company_id=ci.company_id WHERE ci.category_sell IS NOT NULL
      AND ci.is_delete=0 AND u.is_seller=1 AND u.status=1 AND u.is_delete=0 ORDER BY u.user_id LIMIT 10001 FOR UPDATE`) as typeof companies;
  }
  if(!companies.length)return reply({success:false,message:'No company records found.'});
  if(companies.length>10000)return reply({message:'QA mass sync exceeds safe maximum'},413);
  // Validate *all* category/subcategory identifiers before deleting any seller association.
  const source:{companyId:number;uid:number;categories:number[];subIds:number[]}[]=[];
  const companyIds=new Set<number>();
  for(const r of companies){
   const companyId=positiveId(r.company_id),uid=positiveId(r.user_id),cats=parseIds(r.category_sell),subs=parseIds(r.sub_category);
   if(!companyId||!uid||!cats?.length||subs===null||String(r.category_sell??'').length>30000||String(r.sub_category??'').length>30000)return reply({message:'Invalid legacy category values'},422);
   if(companyIds.has(companyId))return reply({message:'Ambiguous company ownership'},409);
   companyIds.add(companyId);
   source.push({companyId,uid,categories:cats,subIds:subs});
  }
  const allCats=[...new Set(source.flatMap(r=>r.categories))],allSubs=[...new Set(source.flatMap(r=>r.subIds))];
  const foundCat=new Set<number>(),subcat=new Map<number,number>();
  for(let i=0;i<allCats.length;i+=250){const ids=allCats.slice(i,i+250);if(!ids.length)continue;
   const list=await sqlRows(c,`SELECT category_id AS id FROM categories WHERE category_id IN (${ids.map(()=>'?').join(',')}) AND is_delete=0 AND status=1 FOR UPDATE`,ids);
   for(const r of list)foundCat.add(Number(r.id));
  }
  for(let i=0;i<allSubs.length;i+=250){const ids=allSubs.slice(i,i+250);if(!ids.length)continue;
   const list=await sqlRows(c,`SELECT sub_category_id AS id,category FROM sub_categories WHERE sub_category_id IN (${ids.map(()=>'?').join(',')}) AND is_delete=0 AND status=1 FOR UPDATE`,ids);
   for(const r of list)subcat.set(Number(r.id),Number(r.category));
  }
  if(allCats.some(v=>!foundCat.has(v))||allSubs.some(v=>!subcat.has(v)))return reply({message:'Invalid linked category/subcategory identifiers'},422);
  if(source.some(item=>item.subIds.some(sub=>!item.categories.includes(subcat.get(sub)!))))
   return reply({message:'Subcategory does not belong to the supplied categories.'},422);
  // Build the complete diff under row locks before writing. Retain matching
  // rows so their UUIDs, timestamps and validation flags survive an import.
  type Pair={categoryId:number;subcategoryId:number|null};
  type Existing=Pair & {id:number;uuid:string|null};
  const plan:{companyId:number;uid:number;add:Pair[];remove:Existing[];keep:Existing[]}[]=[];
  for(const {companyId,uid,categories,subIds} of source){
   const targets=new Map<string,Pair>(),covered=new Set<number>();
   for(const subcategoryId of subIds){
    const categoryId=subcat.get(subcategoryId)!;
    covered.add(categoryId);
    targets.set(categoryId+':'+subcategoryId,{categoryId,subcategoryId});
   }
   for(const categoryId of categories)if(!covered.has(categoryId)){
    targets.set(categoryId+':null',{categoryId,subcategoryId:null});
   }
   const current=await sqlRows(c,`SELECT seller_category_id,uuid,category_id,subcategory_id FROM seller_categories
    WHERE user_id=? ORDER BY seller_category_id FOR UPDATE`,[uid]);
   const keep:Existing[]=[],remove:Existing[]=[];
   for(const row of current){
    const pair={id:Number(row.seller_category_id),uuid:row.uuid==null?null:String(row.uuid),
     categoryId:Number(row.category_id),subcategoryId:row.subcategory_id==null?null:Number(row.subcategory_id)};
    if(targets.delete(pair.categoryId+':'+pair.subcategoryId))keep.push(pair);
    else remove.push(pair);
   }
   plan.push({companyId,uid,add:[...targets.values()],remove,keep});
  }
  const changed=plan.filter(item=>item.add.length||item.remove.length).length;
  if(isolated){
   const digest=createHash('sha256').update(JSON.stringify([process.env.DB_NAME,plan])).digest('hex');
   if(req.headers.get('x-sourceindia-qa-preview')==='1'){
    return reply({success:true,preview:true,changed,digest,plan});
   }
   if(changed&&req.headers.get('x-sourceindia-qa-apply')!==digest){
    return reply({success:false,code:'IMPORT_PREVIEW_REQUIRED',message:'Review the current mapping changes before applying this export.'},409);
   }
  }
  for(const item of plan){
   for(const row of item.remove){
    const deleted=await sqlWrite(c,'DELETE FROM seller_categories WHERE user_id=? AND seller_category_id=?',[item.uid,row.id]);
    if(deleted.affectedRows!==1)return reply({message:'Mapping changed during import'},409);
   }
   for(const pair of item.add){
    await sqlWrite(c,'INSERT INTO seller_categories(uuid,user_id,category_id,subcategory_id,created_at,updated_at) VALUES (?,?,?,?,NOW(),NOW())',
     [randomUUID(),item.uid,pair.categoryId,pair.subcategoryId]);
   }
  }
  if(isolated)return reply({success:true,source:'isolated-company-export',sellers:source.length,changed});
  return reply({success:true,message:'Seller categories inserted successfully (old removed, no duplicate null category).'});
 });
}
export async function bulk184UserPost(req:NextRequest,action:Users184Action):Promise<Response>{
 switch(action){
  case 'forgot-password':return forgot(req);
  case 'verify-forgot-otp':return verifyForgot(req);
  case 'reset-password':return reset(req);
  case 'resend-otp':return resend(req);
  default:return reply({message:'Invalid action'},404);
 }
}
export async function bulk184UserPatch(req:NextRequest,userId:string):Promise<Response>{return updateStatus(req,userId);}
export async function bulk184UserSyncGet(req:NextRequest):Promise<Response>{return fromCompany(req);}
export async function bulk184ProductCategoryGet(req:NextRequest,pathUserId?:string):Promise<Response>{
 const search=new URL(req.url).searchParams;
 const uidValue=pathUserId??search.get('userId');
 if(uidValue===null||uidValue===undefined||uidValue==='')return reply({message:'userId is required'},400);
 const uid=positiveId(uidValue);if(!uid)return reply({message:'Invalid userId'},400);
 const db=localAccountDatabase();if(!db)return dbError();
 try{
  const [products]=await db.execute<Row[]>('SELECT category,sub_category FROM products WHERE user_id=? AND is_delete=0 ORDER BY product_id ASC',[uid]);
  const categories=[...new Set(products.map(p=>Number(p.category)).filter(n=>Number.isSafeInteger(n)&&n>0))];
  const subcategories=[...new Set(products.map(p=>Number(p.sub_category)).filter(n=>Number.isSafeInteger(n)&&n>0))];
  const lookup=async(table:'categories'|'sub_categories',ids:number[]):Promise<Map<number,string>>=>{
   const map=new Map<number,string>();
   for(let i=0;i<ids.length;i+=250){const chunk=ids.slice(i,i+250);if(!chunk.length)continue;
    const col=table==='categories'?'category_id':'sub_category_id';
    const [rows]=await db.execute<Row[]>(`SELECT ${col} AS id,name FROM ${table} WHERE ${col} IN (${chunk.map(()=>'?').join(',')}) AND is_delete=0`,chunk);
    for(const r of rows)map.set(Number(r.id),String(r.name));
   }
   return map;
  };
  const [catNames,subNames]=await Promise.all([lookup('categories',categories),lookup('sub_categories',subcategories)]);
  return reply({userId:uid,category_ids:categories.join(','),categories:categories.map(n=>catNames.get(n)).filter(Boolean).join(', '),
   subcategory_ids:subcategories.join(','),subcategories:subcategories.map(n=>subNames.get(n)).filter(Boolean).join(', ')});
 }catch(err){console.error('BULK184 product category GET',err instanceof Error?err.message:'unknown');return dbError();}
}
