/** BULK181: enquiry lifecycle and OTP/signup on a strictly isolated QA database.
 * Never enables writes in production; no schema migrations; mails sent only to local QA sink.
 */
import 'server-only';
import {productionWritesEnabled} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {randomBytes,randomInt,randomUUID,createHmac,timingSafeEqual} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {issueLocalAuthToken,localAuthSecret} from '@/lib/localAuthToken';
import {ownBearer} from '@/lib/localBulk183UsersCore';
import {adminEmail,deliverQaMail,emailTemplate,qaSmtpReady} from '@/lib/localBulk181EnquiriesMail';

type Action='delete'|'delete_status'|'account_status'|'verify'|'resend-otp'|'submit-otp'|'store';
type Obj=Record<string,unknown>;
type SqlValue=string|number|null;
const response=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const object=(v:unknown):v is Obj=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const identifier=(v:unknown):number|null=>(typeof v==='string'||typeof v==='number')&&/^[1-9][0-9]{0,13}$/.test(String(v))&&Number.isSafeInteger(Number(v))?Number(v):null;
const text=(v:unknown,max=255):string|null=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max?v.trim():null;
const validEmail=(v:unknown):string|null=>{const e=text(v,254)?.toLowerCase();return e&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)?e:null;};
const error=(code:string,status=400)=>response({message:code},status);
const secret=()=>{const s=process.env.BULK181_OTP_SECRET??'';return s.length>=32&&s.length<=512&&!/change.?me|placeholder|example|default/i.test(s)?s:null;};
function gate(req:NextRequest,action:Action):Response|null{
 const p=process.env,name=(p.DB_NAME??'').trim(),host=(p.DB_HOST??'').trim().toLowerCase();
 if(!productionWritesEnabled()&&(p.NODE_ENV==='production'||p.BULK181_WRITES_ENABLED!=='1'||p.BULK181_QA_DB_ACK!==name||!/(?:^|[_-])(qa|test|sandbox)(?:[_-]|$)/i.test(name)||!['localhost','127.0.0.1','::1'].includes(host)))return response({message:'Enquiry writes disabled outside isolated QA database'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return response({message:'Same-origin request required'},403);
 if(action==='verify'||action==='resend-otp'||action==='submit-otp'||action==='store'){
  if(!productionWritesEnabled()&&p.BULK181_QA_PUBLIC_OTP_ENABLED!=='1')return response({message:'Public enquiry OTP flow disabled'},403);
  if(!qaSmtpReady()||!secret()||!localAuthSecret(p.LOCAL_AUTH_JWT_SECRET))return response({message:'QA OTP, account auth or SMTP config unavailable'},503);
 }else if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return response({message:'Valid admin session required'},401);
 return null;
}
async function rows(c:PoolConnection,sql:string,params:SqlValue[]=[]):Promise<RowDataPacket[]>{const [r]=await c.execute<RowDataPacket[]>(sql,params);return r;}
async function execute(c:PoolConnection,sql:string,params:SqlValue[]=[]):Promise<ResultSetHeader>{const [r]=await c.execute<ResultSetHeader>(sql,params);return r;}
const enquiryColumns='enquiry_id AS id,uuid,enquiry_number,type,company_id,user_id,buyer_company_id,quantity,description,category,sub_category,category_name,sub_category_name,status,is_delete,name,email,phone,company,is_approve,created_at,updated_at';
function clean(r:RowDataPacket):Record<string,unknown>{const o:Record<string,unknown>={};for(const [k,v] of Object.entries(r))if(k!=='constructor')o[k]=v;return o;}
async function closeWith(c:PoolConnection,value:unknown,status:number){await c.rollback();return response(value,status);}
async function hardDelete(c:PoolConnection,id:number):Promise<Response>{
 const existing=await rows(c,'SELECT enquiry_id FROM enquiries WHERE enquiry_id=? FOR UPDATE',[id]);
 if(!existing.length)return closeWith(c,{message:'Enquiries not found'},404);
 // Mirror original single-row destroy; existing database foreign-key constraints remain enforced.
 await execute(c,'DELETE FROM enquiries WHERE enquiry_id=?',[id]);await c.commit();return response({message:'Enquiries deleted successfully'});
}
async function markDeleted(c:PoolConnection,id:number):Promise<Response>{
 const [e]=await rows(c,'SELECT * FROM enquiries WHERE enquiry_id=? FOR UPDATE',[id]);if(!e)return closeWith(c,{message:'Enquiry not found'},404);
 await execute(c,'UPDATE enquiries SET is_delete=1,updated_at=NOW() WHERE enquiry_id=?',[id]);
 const children=await rows(c,'SELECT enquiry_user_id FROM enquiry_users WHERE enquiry_id=? ORDER BY enquiry_user_id LIMIT 1 FOR UPDATE',[id]);
 const first=children[0]?.enquiry_user_id?Number(children[0].enquiry_user_id):null;
 const messages=await rows(c,'SELECT enquiry_message_id FROM enquiry_messages WHERE enquiry_id=? ORDER BY enquiry_message_id LIMIT 1 FOR UPDATE',[id]);
 if(messages.length)await execute(c,'UPDATE enquiry_messages SET is_delete=1,updated_at=NOW() WHERE enquiry_message_id=?',[Number(messages[0].enquiry_message_id)]);
 if(first!==null){await execute(c,'UPDATE enquiry_users SET is_delete=1,updated_at=NOW() WHERE enquiry_user_id=?',[first]);
  const [msg]=await rows(c,'SELECT user_message_id FROM user_messages WHERE message_id=? LIMIT 1 FOR UPDATE',[first]);
  if(msg)await execute(c,'UPDATE user_messages SET is_delete=1,updated_at=NOW() WHERE user_message_id=?',[Number(msg.user_message_id)]);
 }
 const [enquiry]=await rows(c,`SELECT ${enquiryColumns} FROM enquiries WHERE enquiry_id=?`,[id]);await c.commit();
 return response({message:'Enquiry and related data marked as deleted',enquiry:clean(enquiry)});
}
/** BULK260: Restore previously soft-deleted lead through its existing delete_status route.
 * Mirrors exactly the related rows changed by markDeleted, under one transaction.
 */
async function restoreDeleted(c:PoolConnection,id:number):Promise<Response>{
 const [enquiry]=await rows(c,'SELECT enquiry_id,is_delete FROM enquiries WHERE enquiry_id=? FOR UPDATE',[id]);
 if(!enquiry)return closeWith(c,{message:'Enquiry not found'},404);
 if(Number(enquiry.is_delete)!==1)return closeWith(c,{message:'Enquiry is not deleted'},409);
 await execute(c,'UPDATE enquiries SET is_delete=0,updated_at=NOW() WHERE enquiry_id=?',[id]);
 const messages=await rows(c,'SELECT enquiry_message_id FROM enquiry_messages WHERE enquiry_id=? ORDER BY enquiry_message_id LIMIT 1 FOR UPDATE',[id]);
 if(messages.length)await execute(c,'UPDATE enquiry_messages SET is_delete=0,updated_at=NOW() WHERE enquiry_message_id=?',[Number(messages[0].enquiry_message_id)]);
 const children=await rows(c,'SELECT enquiry_user_id FROM enquiry_users WHERE enquiry_id=? ORDER BY enquiry_user_id LIMIT 1 FOR UPDATE',[id]);
 const child=children[0]?.enquiry_user_id?Number(children[0].enquiry_user_id):null;
 if(child!==null){
  await execute(c,'UPDATE enquiry_users SET is_delete=0,updated_at=NOW() WHERE enquiry_user_id=?',[child]);
  const [message]=await rows(c,'SELECT user_message_id FROM user_messages WHERE message_id=? LIMIT 1 FOR UPDATE',[child]);
  if(message)await execute(c,'UPDATE user_messages SET is_delete=0,updated_at=NOW() WHERE user_message_id=?',[Number(message.user_message_id)]);
 }
 const [restored]=await rows(c,`SELECT ${enquiryColumns} FROM enquiries WHERE enquiry_id=?`,[id]);
 await c.commit();return response({message:'Enquiry restored successfully',enquiry:clean(restored)});
}
async function approval(c:PoolConnection,id:number,status:number):Promise<Response>{
 const [old]=await rows(c,'SELECT * FROM enquiries WHERE enquiry_id=? FOR UPDATE',[id]);if(!old)return closeWith(c,{message:'Enquiries not found'},404);
 await execute(c,'UPDATE enquiries SET is_approve=?,updated_at=NOW() WHERE enquiry_id=?',[status,id]);
 const [updated]=await rows(c,`SELECT ${enquiryColumns} FROM enquiries WHERE enquiry_id=?`,[id]);
 const [eu]=await rows(c,'SELECT product_id,product_name FROM enquiry_users WHERE enquiry_id=? ORDER BY enquiry_user_id LIMIT 1',[id]);
 const [p]=eu?.product_id?await rows(c,'SELECT title FROM products WHERE product_id=?',[Number(eu.product_id)]):[];
 const [buyer]=old.user_id?await rows(c,'SELECT email,fname,lname,mobile,company_id FROM users WHERE user_id=?',[Number(old.user_id)]):[];
 const [seller]=await rows(c,'SELECT email,fname,lname,mobile,company_id FROM users WHERE company_id=? AND is_seller=1 AND status=1 LIMIT 1',[Number(old.company_id)]);
 const [sellerCo]=seller?.company_id?await rows(c,'SELECT organization_name FROM company_info WHERE company_id=?',[Number(seller.company_id)]):[];
 const [buyerCo]=buyer?.company_id?await rows(c,'SELECT organization_name FROM company_info WHERE company_id=?',[Number(buyer.company_id)]):[];
 const title=String(p?.title??eu?.product_name??'');const base={PRODUCT_TITLE:title,PRODUCT_QUANTITY:String(old.quantity??''),ENQUIRY_NUMBER:String(old.enquiry_number??''),ENQUIRY_DESCRIPTION:String(old.description??''),VENDOR_COMPANY_NAME:String(sellerCo?.organization_name??''),BUYER_COMPANY_NAME:String(buyerCo?.organization_name??''),BUYER_FULLNAME:`${buyer?.fname??''} ${buyer?.lname??''}`.trim(),BUYER_EMAIL:String(buyer?.email??''),BUYER_MOBILE:String(buyer?.mobile??''),SELLER_NAME:`${seller?.fname??''} ${seller?.lname??''}`.trim(),SELLER_FULLNAME:`${seller?.fname??''} ${seller?.lname??''}`.trim(),SELLER_EMAIL:String(seller?.email??''),SELLER_MOBILE:String(seller?.mobile??''),VENDOR_EMAIL:String(seller?.email??''),VENDOR_MOBILE:String(seller?.mobile??''),BUYER_FNAME:String(buyer?.fname??'')};
 const mail:{to:string,subject:string,html:string}[]=[];
 // Express sends approval notifications on a best-effort basis; missing templates do not undo a status update.
 let siteTo='';try{siteTo=await adminEmail(c);}catch{}
 for(const [templateId,to] of [[73,siteTo],[15,String(seller?.email??'')],[16,String(buyer?.email??'')]] as [number,string][]){
  if(!validEmail(to))continue;
  try{const tpl=await emailTemplate(c,templateId,base,'Enquiry Approval Update');mail.push({to,subject:tpl.subject,html:tpl.html});}catch(err){console.error('BULK181 QA approval email template unavailable',err);}
 }
 await c.commit();
 let mailFailures=0;for(const m of mail)try{await deliverQaMail(m);}catch(err){mailFailures++;console.error('BULK181 QA approval notification failed',err);}
 return response({message:'Approve status updated',enquiries:clean(updated),...(mailFailures?{qa_notification_failures:mailFailures}:{})});
}
const makeOtp=(email:string)=>{
 const code=String(randomInt(1000,10000));const expires=Math.floor(Date.now()/1000)+600;
 const hash=createHmac('sha256',secret()!).update(`${email}|${expires}|${code}`).digest('hex');
 return {code,stored:`B181$${expires}$0$${hash}`};
};
function validateOtp(stored:string,otp:string,email:string):'ok'|'invalid'|'expired'|'locked'{
 const match=/^B181\$(\d{10})\$(\d)\$([a-f0-9]{64})$/.exec(stored);
 if(!match)return 'invalid';const expires=Number(match[1]),attempts=Number(match[2]);
 if(expires<Math.floor(Date.now()/1000))return 'expired';if(attempts>=5)return 'locked';
 if(!/^\d{4}$/.test(otp))return 'invalid';
 const actual=createHmac('sha256',secret()!).update(`${email}|${expires}|${otp}`).digest();
 const expected=Buffer.from(match[3],'hex');return timingSafeEqual(actual,expected)?'ok':'invalid';
}
async function issueOtp(c:PoolConnection,email:string,allowCreate:boolean):Promise<Response>{
 const [user]=await rows(c,'SELECT user_id AS id,company_id,fname,lname FROM users WHERE email=? LIMIT 1 FOR UPDATE',[email]);
 if(!user&&!allowCreate)return closeWith(c,{message:'User not found'},404);
 const otp=makeOtp(email);let id=Number(user?.id??0),companyId=Number(user?.company_id??0);
 if(user){await execute(c,'UPDATE users SET otp=?,updated_at=NOW() WHERE user_id=?',[otp.stored,id]);}
 else{
  const company=await execute(c,'INSERT INTO company_info (uuid,company_email,is_verified,created_at,updated_at) VALUES (?,?,0,NOW(),NOW())',[randomUUID(),email]);companyId=company.insertId;
  const password=`SI${new Date().getFullYear()}${randomBytes(8).toString('hex')}`;const hashed=await bcrypt.hash(password,10);
  const inserted=await execute(c,`INSERT INTO users (company_id,fname,lname,email,otp,password,real_password,step,mode,country,state,city,address,remember_token,is_seller,status,payment_status,is_approve,is_email_verify,featured_company,is_intrest,website,products,request_admin,walkin_buyer,created_at,updated_at)
   VALUES (?,'','',?,?,?,?,0,0,'','','','','',0,1,1,0,0,0,0,'','',0,1,NOW(),NOW())`,[companyId,email,otp.stored,hashed,'']);id=inserted.insertId;
 }
 const full=user?`${user.fname??''} ${user.lname??''}`.trim():'User';const tpl=await emailTemplate(c,87,{USER_FNAME:full,OTP:otp.code,USER_OTP:otp.code},'Verify your email');
 // Mail to loopback QA SMTP sink BEFORE commit; rollback if delivery fails.
 await deliverQaMail({to:email,subject:tpl.subject,html:tpl.html});await c.commit();
 return allowCreate?response(user?{exists:true,otpSent:true,userId:id,message:'OTP sent to registered email'}:{exists:false,otpSent:true,userId:id,companyId,message:'User and company created successfully'}):response({message:'OTP resent'});
}
function verifiedSessionToken(email:string,id:number,isSeller:unknown):string{
 const secret=localAuthSecret(process.env.LOCAL_AUTH_JWT_SECRET);
 if(!secret)throw new Error('Local account authentication secret unavailable');
 return issueLocalAuthToken({id,email,is_seller:Number(isSeller)===1?1:0},secret);
}
async function verifyOtp(c:PoolConnection,email:string,otp:string):Promise<Response>{
 const [user]=await rows(c,'SELECT * FROM users WHERE email=? LIMIT 1 FOR UPDATE',[email]);if(!user)return closeWith(c,{message:'Invalid OTP'},400);
 const stored=String(user.otp??'');const validity=validateOtp(stored,otp,email);
 if(validity!=='ok'){
  const match=/^(B181\$\d{10}\$)(\d)(\$[a-f0-9]{64})$/.exec(stored);
  if(match)await execute(c,'UPDATE users SET otp=?,updated_at=NOW() WHERE user_id=?',[match[1]+String(Math.min(5,Number(match[2])+1))+match[3],Number(user.user_id)]);
  await c.commit();return response({message:'Invalid OTP'},400);
 }
 const template=await emailTemplate(c,58,{USER_NAME:`${user.fname??''} ${user.lname??''}`.trim()||email.split('@')[0],USER_EMAIL:email,USER_PASSWORD:otp},'Email verified');
 await execute(c,'UPDATE users SET otp=NULL,is_otp=1,is_email_verify=1,updated_at=NOW() WHERE user_id=?',[Number(user.user_id)]);
 // Deliver through loopback QA SMTP only; rollback verification state if it fails.
 await deliverQaMail({to:email,subject:template.subject,html:template.html});await c.commit();
 const safe=clean(user);delete safe.password;delete safe.real_password;delete safe.otp;delete safe.remember_token;delete safe.email_token;
 safe.id=user.user_id;delete safe.user_id;safe.is_otp=1;safe.is_email_verify=1;
 return response({verified:true,exists:true,token:verifiedSessionToken(String(user.email),Number(user.user_id),user.is_seller),user:safe});
}
function slug(s:string){return s.toLowerCase().trim().replace(/[^a-z0-9\s-]/g,'').replace(/\s+/g,'-').replace(/-+/g,'-').slice(0,150)||'company';}
async function uniqueSlug(c:PoolConnection,name:string):Promise<string>{let base=slug(name),candidate=base,index=1;while(index<200){const found=await rows(c,'SELECT company_id FROM company_info WHERE organization_slug=? LIMIT 1',[candidate]);if(!found.length)return candidate;candidate=base+'-'+index++;}throw new Error('COMPANY_SLUG_EXHAUSTED');}
async function store(c:PoolConnection,req:NextRequest,body:Obj):Promise<Response>{
 const userId=identifier(body.userId),productId=identifier(body.product_id),companyId=identifier(body.enq_company_id),quantity=identifier(body.quantity);
 const name=text(body.name,255),company=text(body.company,255),phone=text(body.phone,80),description=text(body.description,60000);
 if(userId===null||productId===null||companyId===null||quantity===null||!name||!company||!phone||!description)return closeWith(c,{message:'Invalid enquiry submission fields'},400);
 const actor=await ownBearer(req);
 if(!actor||actor.id!==userId)return closeWith(c,{message:'Valid account bearer token required for userId'},401);
 const [product]=await rows(c,'SELECT product_id AS id,user_id,company_id,sub_category,title FROM products WHERE product_id=? LIMIT 1',[productId]);if(!product)return closeWith(c,{message:'Product not found'},404);
 if(Number(product.company_id)!==companyId)return closeWith(c,{message:'Product does not belong to the selected company'},422);
 const [sellerCo]=await rows(c,'SELECT organization_name FROM company_info WHERE company_id=?',[Number(product.company_id)]);
 const [user]=await rows(c,'SELECT * FROM users WHERE user_id=? LIMIT 1 FOR UPDATE',[userId]);if(!user)return closeWith(c,{message:'User not found'},404);
 const [buyerCo]=await rows(c,'SELECT company_id AS id FROM company_info WHERE company_id=? LIMIT 1 FOR UPDATE',[Number(user.company_id)]);if(!buyerCo)return closeWith(c,{message:'Company not found'},404);
 const catIds=String(sellerCo?.category_sell??'').split(',').map(s=>Number(s.trim())).filter(x=>Number.isSafeInteger(x)&&x>0).slice(0,100);
 let categoryIds='',categoryNames='',subIds='',subNames='';
 if(catIds.length){const cats=await rows(c,`SELECT category_id AS id,name FROM categories WHERE category_id IN (${catIds.map(()=>'?').join(',')})`,catIds);categoryIds=cats.map(x=>x.id).join(', ');categoryNames=cats.map(x=>x.name).join(', ');
  if(product.sub_category!==null){const sub=await rows(c,`SELECT sub_category_id AS id,name FROM sub_categories WHERE sub_category_id=? AND category IN (${catIds.map(()=>'?').join(',')})`,[Number(product.sub_category),...catIds]);subIds=sub.map(x=>x.id).join(', ');subNames=sub.map(x=>String(x.name).trim()).join(', ');}}
 await execute(c,`UPDATE users SET fname=?,mobile=?,is_new=1,is_profile=1,is_complete=1,is_walkin_new=1,updated_at=NOW() WHERE user_id=?`,[name,phone,userId]);
 const organizationSlug=await uniqueSlug(c,company);
 await execute(c,'UPDATE company_info SET organization_name=?,organization_slug=?,updated_at=NOW() WHERE company_id=?',[company,organizationSlug,Number(buyerCo.id)]);
 const enquiryNumber=randomBytes(5).toString('hex').slice(0,8).toUpperCase();
 const inserted=await execute(c,`INSERT INTO enquiries (uuid,enquiry_number,company_id,user_id,buyer_company_id,description,type,quantity,category,sub_category,category_name,sub_category_name,status,is_delete,is_approve,created_at,updated_at)
 VALUES (?,?,?,?,?,?,1,?,?,?,?,?,0,0,0,NOW(),NOW())`,[randomUUID(),enquiryNumber,Number(product.user_id),userId,Number(buyerCo.id),description,quantity,categoryIds,subIds,categoryNames,subNames]);
 await execute(c,'INSERT INTO enquiry_users (uuid,enquiry_id,company_id,product_id,product_name,enquiry_status,shortlist,is_delete,created_at,updated_at) VALUES (?,?,?,?,?,0,0,0,NOW(),NOW())',[randomUUID(),inserted.insertId,companyId,productId,String(product.title)]);
 const em=await execute(c,'INSERT INTO enquiry_messages (uuid,seller_company_id,enquiry_id,buyer_company_id,created_at,updated_at,is_delete) VALUES (?,?,?,?,NOW(),NOW(),0)',[randomUUID(),companyId,inserted.insertId,Number(buyerCo.id)]);
 await execute(c,'INSERT INTO user_messages (uuid,user_id,message,message_id,company_id,user_company_id,seller_id,read_message,created_at,updated_at,is_delete) VALUES (?,?,?,?,?,0,0,0,NOW(),NOW(),0)',[randomUUID(),userId,description,em.insertId,Number(buyerCo.id)]);
 const email=validEmail(user.email);if(!email)return closeWith(c,{message:'Invalid account email'},400);
 const buyerName=name;const buyerMobile=phone;const variables={ADMIN_NAME:'Admin',USER_FNAME:name,PRODUCT_TITLE:String(product.title),PRODUCT_QUANTITY:String(quantity),COMPANY_NAME:String(sellerCo?.organization_name??''),USER_NAME:buyerName,BUYER_EMAIL:email,BUYER_MOBILE:buyerMobile,ENQUIRY_NUMBER:enquiryNumber,USER_TYPE:Number(user.is_seller)===1?'Seller':'Buyer',ENQUIRY_DESCRIPTION:description};
 const [confirmation,adminTemplate,adminAddress]=await Promise.all([emailTemplate(c,98,variables,'Enquiry Received'),emailTemplate(c,120,variables,'New Enquiry Received'),adminEmail(c)]);
 // QA mail sink simulates the original confirmation + admin notification without external delivery.
 await deliverQaMail({to:email,subject:confirmation.subject,html:confirmation.html});
 await deliverQaMail({to:adminAddress,subject:adminTemplate.subject,html:adminTemplate.html});
 await c.commit();return response({message:'Enquiry submitted successfully',enquiry_number:enquiryNumber});
}
export async function bulk181Write(req:NextRequest,action:Action,params?:{id:string}):Promise<Response>{
 const denied=gate(req,action);if(denied)return denied;
 if(Number(req.headers.get('content-length')??0)>200000)return response({message:'Request body too large'},413);
 let body:Obj={};if(action!=='delete'&&action!=='delete_status'){
  try{const raw:unknown=await req.json();if(!object(raw))return error('JSON object required');body=raw;}catch{return error('Invalid JSON body');}
 }
 if(action==='delete_status'){
  const raw=await req.text().catch(()=>null);
  if(raw===null)return error('Invalid deletion status body');
  if(raw.trim()){
   try{const parsed:unknown=JSON.parse(raw);if(!object(parsed))return error('JSON object required');body=parsed;}catch{return error('Invalid JSON body');}
  }
  if(body.is_delete!==undefined&&body.is_delete!==0&&body.is_delete!==1)return error('Invalid delete status. Use 0 (restore) or 1 (delete).');
 }
 const id=['delete','delete_status','account_status'].includes(action)?identifier(params?.id):null;
 if(['delete','delete_status','account_status'].includes(action)&&id===null)return error('Invalid enquiry ID');
 if(action==='account_status'&&body.is_approve!==0&&body.is_approve!==1)return response({message:'Invalid account status. Use 1 (Active) or 0 (Deactive).'},400);
 const email=['verify','resend-otp','submit-otp'].includes(action)?validEmail(body.email):null;
 if(['verify','resend-otp','submit-otp'].includes(action)&&!email)return error('Valid email is required');
 if(action==='submit-otp'&&typeof body.otp!=='string')return error('OTP is required');
 const pool=localAccountDatabase();if(!pool)return response({error:'Local database not configured'},503);
 const c=await pool.getConnection();try{
  await c.beginTransaction();
  switch(action){
   case 'delete':return await hardDelete(c,id!);
   case 'delete_status':return body.is_delete===0?await restoreDeleted(c,id!):await markDeleted(c,id!);
   case 'account_status':return await approval(c,id!,Number(body.is_approve));
   case 'verify':return await issueOtp(c,email!,true);
   case 'resend-otp':return await issueOtp(c,email!,false);
   case 'submit-otp':return await verifyOtp(c,email!,String(body.otp));
   case 'store':return await store(c,req,body);
  }
 }catch(err){try{await c.rollback();}catch{}console.error('BULK181 guarded write failed',err);return response({message:'Server error'},500);}finally{c.release();}
}
