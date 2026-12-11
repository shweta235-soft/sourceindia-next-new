/** BULK182: Native enquiry submissions. Runtime mutations and QA SMTP delivery are unavailable outside local sandbox.
 * No schema migrations or external emails. Single DB transaction per request; delivery to a loopback QA sink only.
 */
import 'server-only';
import {enquiryProduct} from '@/lib/enquiryProduct';
import {productionWritesEnabled} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {randomBytes,randomUUID} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {ownBearer} from '@/lib/localBulk183UsersCore';
import {qaSmtpReady,deliverQaMail,emailTemplate,adminEmail} from '@/lib/localBulk181EnquiriesMail';

type Action='submit-enquiry'|'user-submit-enquiry'|'send-message-connect';
type Obj=Record<string,unknown>;
type Arg=string|number|null;
type Letter={to:string;subject:string;html:string};
const response=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const isObject=(v:unknown):v is Obj=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const id=(v:unknown):number|null=>(typeof v==='number'||typeof v==='string')&&/^[1-9]\d{0,13}$/.test(String(v))&&Number.isSafeInteger(Number(v))?Number(v):null;
const stringValue=(v:unknown,max=255):string|null=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max?v.trim():null;
const email=(v:unknown):string|null=>{const s=stringValue(v,254)?.toLowerCase();return s&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:null;};
function gate(req:NextRequest):Response|null{
 const env=process.env,name=(env.DB_NAME??'').trim(),host=(env.DB_HOST??'').trim().toLowerCase();
 if(!productionWritesEnabled()&&(env.NODE_ENV==='production'||env.BULK182_WRITES_ENABLED!=='1'||env.BULK182_QA_DB_ACK!==name||!/(?:^|[_-])(qa|test|sandbox)(?:[_-]|$)/i.test(name)||!['localhost','127.0.0.1','::1'].includes(host)))return response({message:'BULK182 writes disabled outside isolated QA database'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return response({message:'Same-origin request required'},403);
 if(!qaSmtpReady())return response({message:'Local QA SMTP sink unavailable'},503);
 return null;
}
async function get(c:PoolConnection,sql:string,args:Arg[]=[]):Promise<RowDataPacket[]>{const [rows]=await c.execute<RowDataPacket[]>(sql,args);return rows;}
async function put(c:PoolConnection,sql:string,args:Arg[]=[]):Promise<ResultSetHeader>{const [row]=await c.execute<ResultSetHeader>(sql,args);return row;}
async function json(req:NextRequest):Promise<Obj|null>{if(Number(req.headers.get('content-length')??0)>65536)return null;if(!req.headers.get('content-type')?.toLowerCase().includes('application/json'))return null;try{const body:unknown=await req.json();return isObject(body)?body:null;}catch{return null;}}
function clientIp(req:NextRequest){const ip=(req.headers.get('x-forwarded-for')??'').split(',')[0]?.trim();return ip&&ip.length<60?ip:'0.0.0.0';}
function makeRandomEnquiryNumber(){return randomBytes(6).toString('hex').toUpperCase().slice(0,8);}
function rowObject(r:RowDataPacket){const out:Record<string,unknown>={};for(const [k,v] of Object.entries(r))if(k!=='constructor')out[k]=v;return out;}
async function sendAll(mail:Letter[]){let failures=0;for(const m of mail){try{await deliverQaMail(m);}catch(err){failures++;console.error('BULK182 QA mail send failed',err);}}return failures;}
async function openEnquiry(c:PoolConnection,req:NextRequest,body:Obj):Promise<{value:unknown;status:number;mail:Letter[]}> {
 const isAuthenticated=body.isAuthenticated===true;const errors:Record<string,string>={};
 const title=stringValue(body.title),description=stringValue(body.description,20000);
 if(!title)errors.title='Enquiry title is required';if(!description)errors.description='Description is required';
 const userId=id(body.user_id);
 if(isAuthenticated){if(!userId)errors.user_id='Valid user ID is required';}
 else {if(!stringValue(body.name))errors.name='Name is required';if(!email(body.email))errors.email='Valid email is required';if(!stringValue(body.company))errors.company='Company name is required';}
 if(Object.keys(errors).length)return {status:422,value:{success:false,errors},mail:[]};
 let actor:Obj|undefined,linkedId=userId;
 if(isAuthenticated){[actor]=await get(c,'SELECT user_id AS id,fname,lname,email,mobile,company_id FROM users WHERE user_id=? AND is_delete=0 FOR UPDATE',[userId!]);if(!actor)return {status:404,value:{success:false,message:'User not found'},mail:[]};}
 else{
  const guestEmail=email(body.email)!,guestName=stringValue(body.name)!,guestCompany=stringValue(body.company)!;
  const [existing]=await get(c,'SELECT user_id AS id FROM users WHERE email=? FOR UPDATE',[guestEmail]);
  if(existing)return {status:409,value:{success:false,message:'Email is already registered. Please authenticate.'},mail:[]};
  const company=await put(c,'INSERT INTO company_info (uuid,organization_name,user_type,is_verified,is_star_seller,featured_company,is_delete,created_at,updated_at) VALUES (?,?,0,0,0,0,0,NOW(),NOW())',[randomUUID(),guestCompany]);
  const password=randomBytes(32).toString('base64url'),hashed=await bcrypt.hash(password,10);
  const created=await put(c,"INSERT INTO users (company_id,fname,lname,email,mobile,user_company,password,real_password,is_seller,is_delete,status,step,mode,payment_status,is_approve,is_email_verify,featured_company,is_intrest,city,address,remember_token,website,products,request_admin,walkin_buyer,created_at,updated_at) VALUES (?,?,'',?,?,?,?,'',0,0,1,0,0,1,0,0,0,0,'','','','','',0,1,NOW(),NOW())",[company.insertId,guestName,guestEmail,stringValue(body.phone,30),guestCompany,hashed]);
  linkedId=created.insertId;
  actor={id:created.insertId,fname:guestName,lname:'',email:guestEmail,mobile:body.phone??null,company_id:company.insertId};
 }
 const name=isAuthenticated?stringValue(body.name)??String(actor?.fname??''):stringValue(body.name)!;
 const recipient=isAuthenticated?email(body.email)??email(actor?.email)!:email(body.email)!;
 const company=isAuthenticated?stringValue(body.company)??'':stringValue(body.company)!;
 const phone=stringValue(body.phone,30)??String(actor?.mobile??'');
 // Original model declares status INTEGER; 0 means pending. Legacy controller writes 'pending' string.
 const created=await put(c,'INSERT INTO open_enquriys (uuid,title,description,user_id,ip_address,is_home,status,is_delete,is_email,name,email,phone,company,created_at,updated_at) VALUES (?,?,?,?,?,0,0,0,0,?,?,?,?,NOW(),NOW())',[randomUUID(),title!,description!,linkedId!,clientIp(req),name,recipient,phone,company]);
 if(isAuthenticated)await put(c,'INSERT INTO user_activity (uuid,user_id,type,is_side,created_at,updated_at) VALUES (?, ?, ?, ?, NOW(),NOW())',[randomUUID(),linkedId!,'open_enquiry_created','front']);
 const [inserted]=await get(c,'SELECT open_enquriy_id AS id,uuid,title,description,user_id,ip_address,is_home,status,is_delete,is_email,name,email,phone,company,created_at,updated_at FROM open_enquriys WHERE open_enquriy_id=?',[created.insertId]);
 const letters:Letter[]=[];
 const fullName=`${actor?.fname??''} ${actor?.lname??''}`.trim();
 // User confirmation uses legacy template 88. Admin receives template 72.
 if(recipient){const tpl=await emailTemplate(c,88,{USER_FNAME:fullName||name},'Enquiry submit successfully');letters.push({to:recipient,subject:tpl.subject,html:tpl.html});}
 const admin=await adminEmail(c);const tpl=await emailTemplate(c,72,{TITLE:title!,USER_NAME:fullName||name,MESSAGE:description!,LINK:''},'New Enquiry Received');letters.push({to:admin,subject:tpl.subject,html:tpl.html});
 return {value:{success:true,message:'New Enquiry Added Successfully',data:rowObject(inserted)},status:200,mail:letters};
}
async function productEnquiry(c:PoolConnection,body:Obj):Promise<{value:unknown;status:number;mail:Letter[]}>{
 const userId=id(body.userId),productId=id(body.product_id),companyId=id(body.enq_company_id),quantity=id(body.quantity),description=stringValue(body.description,20000);
 if(!userId||!productId||!companyId||!quantity||!description)return {value:{message:'Valid userId, quantity, description, product_id and enq_company_id required'},status:400,mail:[]};
 const selected=await enquiryProduct(c,productId,companyId);
 if('status' in selected)return {value:{message:selected.message},status:selected.status,mail:[]};
 const {product}=selected;
 const [sender]=await get(c,'SELECT u.user_id AS id,u.company_id,u.fname,u.lname,u.email,u.mobile,u.walkin_buyer,c.organization_name FROM users u LEFT JOIN company_info c ON c.company_id=u.company_id WHERE u.user_id=? AND u.is_delete=0 LIMIT 1',[userId]);
 if(!sender)return {value:{message:'User not found'},status:404,mail:[]};
 if(!id(sender.company_id))return {value:{message:'Buyer company not found'},status:404,mail:[]};
 const [receiver]=await get(c,'SELECT u.user_id AS id,u.company_id,u.fname,u.lname,u.email,u.mobile,c.organization_name FROM users u LEFT JOIN company_info c ON c.company_id=u.company_id WHERE u.company_id=? AND u.is_seller=1 AND u.status=1 LIMIT 1',[companyId]);
 if(!receiver)return {value:{message:'Seller not found'},status:404,mail:[]};
 const enquiryNumber=makeRandomEnquiryNumber(),approval=Number(sender.walkin_buyer)===1?0:1;
 const enquiry=await put(c,'INSERT INTO enquiries (uuid,enquiry_number,company_id,buyer_company_id,user_id,type,quantity,is_approve,description,category,sub_category,category_name,sub_category_name,status,is_delete,created_at,updated_at) VALUES (?,?,?,?,?,1,?,?,?,?,?,?,?,0,0,NOW(),NOW())',[randomUUID(),enquiryNumber,Number(product.user_id),Number(sender.company_id),userId,quantity,approval,description,product.category,product.sub_category,product.category_name,product.sub_category_name]);
 await put(c,'INSERT INTO enquiry_users (uuid,enquiry_id,company_id,product_id,product_name,enquiry_status,shortlist,is_delete,created_at,updated_at) VALUES (?,?,?,?,?,0,0,0,NOW(),NOW())',[randomUUID(),enquiry.insertId,companyId,productId,String(product.title)]);
 const entry=await put(c,'INSERT INTO enquiry_messages (uuid,seller_company_id,enquiry_id,buyer_company_id,is_delete,created_at,updated_at) VALUES (?,?,?,?,0,NOW(),NOW())',[randomUUID(),companyId,enquiry.insertId,Number(sender.company_id)]);
 await put(c,'INSERT INTO user_messages (uuid,user_id,message,message_id,company_id,user_company_id,seller_id,read_message,is_delete,created_at,updated_at) VALUES (?,?,?,?,?,0,0,0,0,NOW(),NOW())',[randomUUID(),userId,description,entry.insertId,Number(sender.company_id)]);
 const params={BUYER_FNAME:String(sender.fname??''),PRODUCT_TITLE:String(product.title),PRODUCT_QUANTITY:String(quantity),VENDOR_COMPANY_NAME:String(receiver.organization_name??''),SELLER_NAME:String(receiver.fname??''),VENDOR_EMAIL:String(receiver.email??''),VENDOR_MOBILE:String(receiver.mobile??''),ENQUIRY_DESCRIPTION:description,ENQUIRY_NUMBER:enquiryNumber,BUYER_FULLNAME:`${sender.fname??''} ${sender.lname??''}`.trim(),BUYER_EMAIL:String(sender.email??''),BUYER_MOBILE:String(sender.mobile??'')};
 const letters:Letter[]=[];
 const sellerTemplate=await emailTemplate(c,15,params,'New company enquiry received');letters.push({to:String(receiver.email),subject:sellerTemplate.subject,html:sellerTemplate.html});
 if(Number(sender.walkin_buyer)!==1){const buyerTemplate=await emailTemplate(c,16,params,'Buyer company enquiry mail');letters.push({to:String(sender.email),subject:buyerTemplate.subject,html:buyerTemplate.html});
  const confirm=await emailTemplate(c,8,{VENDOR_COMPANY_NAME:String(receiver.organization_name??''),PRODUCT_TITLE:String(product.title),PRODUCT_QUANTITY:String(quantity),BUYER_FULLNAME:params.BUYER_FULLNAME,BUYER_EMAIL:String(sender.email??''),BUYER_MOBILE:String(sender.mobile??''),ENQUIRY_NUMBER:enquiryNumber,USER_TYPE:'Buyer',ENQUIRY_DESCRIPTION:description},'Enquiry Received');
  // The original confirmation helper builds template 8 but does not send it; validate only.
  void confirm;
 }else {const guest=await emailTemplate(c,98,{USER_FNAME:String(sender.fname??'')},'Enquiry Received');letters.push({to:String(sender.email),subject:guest.subject,html:guest.html});}
 const site=await adminEmail(c);const adminTemplate=await emailTemplate(c,Number(sender.walkin_buyer)===0?14:120,{ADMIN_NAME:'Admin',PRODUCT_TITLE:String(product.title),PRODUCT_QUANTITY:String(quantity),COMPANY_NAME:String(receiver.organization_name??''),USER_NAME:params.BUYER_FULLNAME,BUYER_EMAIL:String(sender.email??''),BUYER_MOBILE:String(sender.mobile??''),ENQUIRY_NUMBER:enquiryNumber,USER_TYPE:'Buyer',ENQUIRY_DESCRIPTION:description},'New Enquiry Received');letters.push({to:site,subject:adminTemplate.subject,html:adminTemplate.html});
 return {value:{message:'Enquiry submitted successfully',enquiry_number:enquiryNumber},status:200,mail:letters};
}
async function connectMessage(c:PoolConnection,body:Obj):Promise<{value:unknown;status:number;mail:Letter[]}>{
 const senderId=id(body.logged_in_user_id),companyId=id(body.company_id),title=stringValue(body.title,255),message=stringValue(body.message,255);
 if(!senderId||!companyId||!title||!message)return {value:{message:'Valid logged_in_user_id, company_id, title and message required'},status:400,mail:[]};
 const [sender]=await get(c,'SELECT user_id AS id,company_id FROM users WHERE user_id=? AND is_delete=0 LIMIT 1',[senderId]);if(!sender)return {value:{message:'User not found'},status:404,mail:[]};
 const [company]=sender.company_id?await get(c,'SELECT organization_name FROM company_info WHERE company_id=?',[Number(sender.company_id)]):[];
 const [receiver]=await get(c,'SELECT user_id AS id,fname,lname,email FROM users WHERE company_id=? ORDER BY user_id ASC LIMIT 1',[companyId]);
 if(!receiver)return {value:{message:'Company user not found'},status:404,mail:[]};
 const tpl=await emailTemplate(c,67,{USER_NAME:`${receiver.fname??''} ${receiver.lname??''}`.trim(),SENDER_USER:String(company?.organization_name??''),TITLE:title,MESSAGE:message},'New message');
 await put(c,'INSERT INTO buyerenquiry (uuid,user_id,reciever_id,title,message,created_at,updated_at) VALUES (?,?,?,?,?,NOW(),NOW())',[randomUUID(),senderId,Number(receiver.id),title,message]);
 return {value:{message:'Mail sent successfully'},status:200,mail:[{to:String(receiver.email),subject:tpl.subject,html:tpl.html}]};
}
export async function bulk182EnquiriesPost(req:NextRequest,action:Action):Promise<Response>{
 const blocked=gate(req);if(blocked)return blocked;
 const data=await json(req);if(!data)return response({message:'JSON object body required, maximum 64 KB'},400);
 // Public guest enquiries are permitted only on the isolated QA database. All identity-bearing
 // submissions must be bound to an active account bearer token, never to an untrusted body ID.
 const actingId=action==='user-submit-enquiry'?id(data.userId):action==='send-message-connect'?id(data.logged_in_user_id):data.isAuthenticated===true?id(data.user_id):null;
 const needsAuth=action!=='submit-enquiry'||data.isAuthenticated===true;
 if(needsAuth){
  if(!actingId)return response({message:'Authenticated user ID is required'},400);
  let actor:Awaited<ReturnType<typeof ownBearer>>;
  try{actor=await ownBearer(req);}catch{return response({message:'Account authentication temporarily unavailable'},503);}
  if(!actor||actor.id!==actingId)return response({message:'Valid matching account bearer token required'},401);
 }
 const db=localAccountDatabase();if(!db)return response({message:'Local QA database unavailable'},503);
 let conn:PoolConnection|undefined;
 try{
  conn=await db.getConnection();await conn.beginTransaction();
  const result=action==='submit-enquiry'?await openEnquiry(conn,req,data):action==='user-submit-enquiry'?await productEnquiry(conn,data):await connectMessage(conn,data);
  if(result.status>=400){await conn.rollback();return response(result.value,result.status);}
  await conn.commit();
  const failures=await sendAll(result.mail);
  if(failures){return response({...result.value as Record<string,unknown>,warning:'Enquiry saved, but QA notification delivery failed',qa_notification_failures:failures},200);}
  return response(result.value,result.status);
 }catch(err){if(conn)try{await conn.rollback();}catch{}console.error('BULK182 enquiry post failed',err);return response({error:'Enquiry operation failed'},500);}finally{conn?.release();}
}
