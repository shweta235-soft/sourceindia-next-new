import {productImageReferences} from '@/lib/productImageReferences';
/** BULK189 Products writes: source-equivalent routes, QA-only DB, local-only mail and isolated files.
 * Intentional safety deviations: authenticated admin, same-origin, deny production/remote DB,
 * and no delete/update of unowned product media. No stub handlers.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import 'server-only';
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {randomUUID,randomBytes} from 'node:crypto';
import {resolve,join,sep,extname,relative,isAbsolute} from 'node:path';
import {lstat,mkdir,realpath,writeFile,unlink,rename} from 'node:fs/promises';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {ownBearer} from '@/lib/localBulk183UsersCore';
import {qaSmtpReady,deliverQaMail,emailTemplate,adminEmail} from '@/lib/localBulk181EnquiriesMail';

type V=string|number|null;
type Row=RowDataPacket;
const respond=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const positive=(v:unknown)=>/^[1-9]\d{0,13}$/.test(String(v??''))&&Number.isSafeInteger(Number(v))?Number(v):null;
const flag=(v:unknown)=>v===0||v===1?v:null;
const clean=(v:unknown,max=255)=>typeof v==='string'&&v.trim().length>0&&v.length<=max?v.trim():null;
const rows=async(c:PoolConnection,s:string,a:V[]=[]):Promise<Row[]>=>{const [r]=await c.execute<Row[]>(s,a);return r;};
const exec=async(c:PoolConnection,s:string,a:V[]=[]):Promise<ResultSetHeader>=>{const [r]=await c.execute<ResultSetHeader>(s,a);return r;};
const unavailable=()=>respond({message:'Local QA database unavailable'},503);
const error=(err:unknown)=>{console.error('BULK189 product operation failed',err instanceof Error?err.message:'Unknown');return respond({message:'Product service error'},500);};
export function guard(req:NextRequest,mail=false):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 const name=(process.env.DB_NAME??'').trim(),host=(process.env.DB_HOST??'').trim().toLowerCase();
 if(process.env.NODE_ENV==='production'||process.env.BULK189_WRITES_ENABLED!=='1'||process.env.BULK189_QA_DB_ACK!==name||!/(?:^|[-_])(qa|test|sandbox)(?:[-_]|$)/i.test(name)||!['127.0.0.1','localhost','::1'].includes(host))return respond({message:'BULK189 mutations disabled outside isolated QA database'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return respond({message:'Same-origin request required'},403);
 if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return respond({message:'Admin session required'},401);
 if(mail&&!qaSmtpReady())return respond({message:'Isolated local QA SMTP sink required'},503);
 return null;
}
function sellerWriteGuard(req:NextRequest):Response|null{
 const name=(process.env.DB_NAME??'').trim(),host=(process.env.DB_HOST??'').trim().toLowerCase();
 if(process.env.NODE_ENV==='production'||productionWritesEnabled()||process.env.BULK189_WRITES_ENABLED!=='1'||
   process.env.BULK189_QA_DB_ACK!==name||!/(?:^|[-_])(qa|test|sandbox)(?:[-_]|$)/i.test(name)||
   !['127.0.0.1','localhost','::1'].includes(host))return respond({message:'Seller product writes are available only in the isolated QA database'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return respond({message:'Same-origin request required'},403);
 return null;
}
async function json(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!req.headers.get('content-type')?.includes('application/json')||Number(req.headers.get('content-length')??0)>131072)return null;
 try{const b:unknown=await req.json();return b&&typeof b==='object'&&!Array.isArray(b)?b as Record<string,unknown>:null;}catch{return null;}
}
function qaRoot():string|null{
 const raw=(productionWritesEnabled()?process.env.SOURCEINDIA_UPLOAD_ROOT:process.env.BULK189_QA_UPLOAD_ROOT)?.trim()??'';
 if(!raw||!isAbsolute(raw))return null;
 const root=resolve(raw),project=resolve(process.cwd());
 if(root.length<12||root===project||root.startsWith(project+sep)||root===resolve('/'))return null;
 if(!productionWritesEnabled()&&!root.split(/[\\/]/).some(part=>/^(qa|test|sandbox)([-_].*)?$/i.test(part)))return null;
 return root;
}
type Upload={name:string;data:Buffer;destination:string;filePath:string};
async function imageParts(form:FormData,limit=10):Promise<Upload[]>{
 const all=form.getAll('files');if(all.length>limit)throw Error('Too many image files');
 if(!all.length)return [];
 const root=qaRoot();if(!root)throw Error('Upload storage is not configured (SOURCEINDIA_UPLOAD_ROOT).');
 const result:Upload[]=[];
 for(const entry of all){if(!(entry instanceof File))throw Error('Invalid image upload');
  if(entry.size<1||entry.size>5*1024*1024)throw Error('Image must be 1 byte–5 MB');
  const ext=extname(entry.name).toLowerCase();if(!['.jpg','.jpeg','.png','.webp'].includes(ext))throw Error('Unsupported image extension');
  const data=Buffer.from(await entry.arrayBuffer());
  const valid=(ext==='.jpg'||ext==='.jpeg')?(data[0]===255&&data[1]===216&&data[2]===255):ext==='.png'?data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):(data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP');
  if(!valid)throw Error('Image signature mismatch');
  const name='si189-'+randomBytes(16).toString('hex')+ext;
  result.push({name,data,destination:join(root,'upload','products',name),filePath:'upload/products/'+name});
 }
 return result;
}
async function writeImages(uploads:Upload[]):Promise<string[]>{
 if(!uploads.length)return [];
 const root=qaRoot();if(!root)throw Error('Isolated QA upload root required');
 const target=join(root,'upload','products');await mkdir(target,{recursive:true});
 const rootReal=await realpath(root),targetReal=await realpath(target);
 if(!targetReal.startsWith(rootReal+sep))throw Error('QA storage escaped root');
 const created:string[]=[];
 try{for(const item of uploads){const dst=join(targetReal,item.name);await writeFile(dst,item.data,{flag:'wx',mode:0o600});created.push(dst);}return created;}
 catch(e){await cleanupFiles(created);throw e;}
}
async function cleanupFiles(paths:string[]):Promise<void>{for(const p of paths){try{await unlink(p);}catch{/* cleanup best-effort, logged by caller */}}}
async function input(req:NextRequest):Promise<{fields:Record<string,unknown>;uploads:Upload[]}|null>{
 const mime=req.headers.get('content-type')??'';
 if(mime.includes('multipart/form-data')){
  if(Number(req.headers.get('content-length')??0)>55*1024*1024)throw Error('Multipart request too large');
  const form=await req.formData(),fields:Record<string,unknown>={};
  for(const [k,v] of form.entries())if(typeof v==='string'){if(k in fields)throw Error('Duplicate form field '+k);fields[k]=v;}
  for(const k of ['user_id','category','sub_category','item_category_id','item_subcategory_id','item_id','keyword_id','is_gold','is_featured','is_recommended','best_product','status'])if(typeof fields[k]==='string'&&fields[k]!==''){const n=Number(fields[k]);if(Number.isInteger(n))fields[k]=n;}
  return {fields,uploads:await imageParts(form)};
 }
 if(mime.includes('application/json')){const fields=await json(req);return fields?{fields,uploads:[]}:null;}
 return null;
}
const accepted=['user_id','title','code','article_number','category','sub_category','is_gold','is_featured','is_recommended','best_product','status','application','short_description','description','item_category_id','item_subcategory_id','item_id','keyword_id','core_activity','activity','segment','product_service'] as const;
// Last four legacy inputs are silently ignored by the Sequelize Products model (not columns).
const legacyIgnored=new Set(['core_activity','activity','segment','product_service']);
const numeric=new Set(['user_id','category','sub_category','item_category_id','item_subcategory_id','item_id','keyword_id','core_activity','activity','segment','product_service']);
const flags=new Set(['is_gold','is_featured','is_recommended','best_product','status']);
function fields(input:Record<string,unknown>):{values:Record<string,V>,message?:string}{
 const values:Record<string,V>={};
 if(Object.keys(input).some(k=>!(accepted as readonly string[]).includes(k)))return {values,message:'Unsupported product field'};
 for(const k of accepted){if(!(k in input)||legacyIgnored.has(k))continue;const v=input[k];
  if(v===''||v===undefined||v===null){if(['title','short_description','user_id','category'].includes(k))return {values,message:'Invalid '+k};values[k]=null;continue;}
  if(numeric.has(k)){const n=positive(v);if(n===null)return {values,message:'Invalid '+k};values[k]=n;}
  else if(flags.has(k)){const n=flag(v);if(n===null)return {values,message:'Invalid '+k+' (0 or 1)'};values[k]=n;}
  else {const str=clean(v,['description','short_description'].includes(k)?20000:255);if(!str)return {values,message:'Invalid '+k};values[k]=str;}
 }
 for(const k of ['user_id','title','category','short_description'])if(values[k]===undefined||values[k]===null)return {values,message:'Required field '+k};
 if(values.status===undefined)values.status=0;
 return {values};
}
const baseSlug=(text:string)=>text.normalize('NFKD').toLowerCase().replace(/[^a-z0-9\s-]/g,'').trim().replace(/[\s-]+/g,'-').slice(0,160);
async function uniqueSlug(c:PoolConnection,title:string,excludeId?:number){const slug=baseSlug(title);if(!slug)throw Error('Title cannot produce slug');
 for(let i=1;i<=100;i++){const value=i===1?slug:slug+'-'+i;
  const found=excludeId===undefined
   ?await rows(c,'SELECT product_id FROM products WHERE slug=? LIMIT 1',[value])
   :await rows(c,'SELECT product_id FROM products WHERE slug=? AND product_id<>? LIMIT 1',[value,excludeId]);
  if(!found.length)return value;}
 throw Error('Unable to generate unique product slug');
}
async function dbProduct(c:PoolConnection,id:number){const [row]=await rows(c,'SELECT p.*,p.product_id AS id FROM products p WHERE p.product_id=? LIMIT 1',[id]);return row??null;}
function productVariables(user:Row,company:Row|null,product:Row){
 const name=[user.fname??'',user.lname??''].join(' ').trim();return {
  SELLER_FNAME:name,USER_NAME:name,USER_FNAME:String(user.fname??''),USER_LNAME:String(user.lname??''),USER_EMAIL:String(user.email??''),USER_MOBILE:String(user.mobile??''),
  COMPANY_NAME:String(company?.organization_name??''),PRODUCT_NAME:String(product.title??''),PRODUCT_TITLE:String(product.title??''),
  CATEGORY:'',SUB_CATEGORY:'',CODE:String(product.code??''),ARTICLE_NUMBER:String(product.article_number??''),DESCRIPTION:String(product.description??''),SHORT_DESCRIPTION:String(product.short_description??''),USER_TYPE:Number(user.is_seller)===1?'Seller':'Buyer',ADMIN_NAME:'Admin'
 };
}
async function sendProductNotifications(c:PoolConnection,uid:number,cid:number,pid:number,isFirst:boolean,wasIncomplete:boolean,approved=false):Promise<void>{
 const [user]=await rows(c,'SELECT user_id,fname,lname,email,mobile,is_seller FROM users WHERE user_id=? LIMIT 1',[uid]);
 const [company]=await rows(c,'SELECT company_id,organization_name FROM company_info WHERE company_id=? LIMIT 1',[cid]);
 const product=await dbProduct(c,pid);if(!user||!product)return;
 const v=productVariables(user,company??null,product);
 const [category]=product.category?await rows(c,'SELECT name FROM categories WHERE category_id=? LIMIT 1',[Number(product.category)]):[];
 const [sub]=product.sub_category?await rows(c,'SELECT name FROM sub_categories WHERE sub_category_id=? LIMIT 1',[Number(product.sub_category)]):[];
 v.CATEGORY=String(category?.name??'');v.SUB_CATEGORY=String(sub?.name??'');
 const recipient=String(user.email??'');const messages: {id:number;to:string;subject:string}[]=[];
 if(approved)messages.push({id:103,to:recipient,subject:'Product approved'});
 else{
  messages.push({id:37,to:recipient,subject:'Your product was added'});
  try{messages.push({id:36,to:await adminEmail(c),subject:'New company product added'});}catch{/* optional admin email */}
  if(isFirst&&wasIncomplete){messages.push({id:65,to:recipient,subject:'Product processed'});try{messages.push({id:102,to:await adminEmail(c),subject:'First product added'});}catch{}}
 }
 for(const msg of messages){
  if(!/^\S+@\S+\.\S+$/.test(msg.to))continue;
  try{const tpl=await emailTemplate(c,msg.id,v,msg.subject);await deliverQaMail({to:msg.to,subject:tpl.subject,html:tpl.html});}
  catch(err){console.warn('BULK189 optional QA template mail failed',msg.id,err instanceof Error?err.message:'Unknown');}
 }
}
async function createProductRecord(req:NextRequest,sellerId?:number):Promise<Response>{
 let parsed;try{parsed=await input(req);}catch(err){return respond({message:err instanceof Error?err.message:'Invalid upload'},400);}
 if(!parsed)return respond({message:'JSON or multipart/form-data required'},415);
 if(sellerId!==undefined)parsed.fields.user_id=sellerId;
 const checked=fields(parsed.fields);if(checked.message)return respond({message:checked.message},400);
 const pool=localAccountDatabase();if(!pool)return unavailable();let c:PoolConnection|undefined;let written:string[]=[];
 try{
  c=await pool.getConnection();await c.beginTransaction();
  const uid=checked.values.user_id as number;const [user]=await rows(c,'SELECT user_id,company_id,is_product,is_complete,is_delete,is_seller,is_company,member_role,status FROM users WHERE user_id=? LIMIT 1 FOR UPDATE',[uid]);
  if(!user||Number(user.is_delete)!==0||!positive(user.company_id)){await c.rollback();return respond({message:'User/company not found'},404);}
  if(sellerId!==undefined&&(Number(user.status)!==1||Number(user.is_seller)!==1||Number(user.is_company)!==1||![1,3].includes(Number(user.member_role)))){await c.rollback();return respond({message:'An eligible seller account is required'},403);}
  const cid=Number(user.company_id);const [company]=await rows(c,'SELECT company_id FROM company_info WHERE company_id=? AND is_delete=0 LIMIT 1',[cid]);
  if(!company){await c.rollback();return respond({message:'User company not found'},404);}
  const [count]=await rows(c,'SELECT COUNT(*) AS n FROM products WHERE company_id=?',[cid]);
  const first=Number(count?.n??0)===0,wasIncomplete=Number(user.is_complete)===0;
  const slug=await uniqueSlug(c,String(checked.values.title));
  written=await writeImages(parsed.uploads);
  const ids:number[]=[];
  for(const file of parsed.uploads){const result=await exec(c,'INSERT INTO upload_images(uuid,file,created_at,updated_at) VALUES(?,?,NOW(),NOW())',[randomUUID(),file.filePath]);ids.push(result.insertId);}
  const full={...checked.values,company_id:cid,slug,file_id:ids[0]??null,file_ids:ids.join(','),is_approve:0,is_delete:0,uuid:randomUUID()};
  const keys=Object.keys(full);const result=await exec(c,`INSERT INTO products(${keys.join(',')},created_at,updated_at) VALUES(${keys.map(()=>'?').join(',')},NOW(),NOW())`,keys.map(k=>full[k as keyof typeof full] as V));
  await exec(c,'UPDATE users SET is_product=1,is_complete=1,updated_at=NOW() WHERE user_id=? AND is_delete=0',[uid]);
  const product=await dbProduct(c,result.insertId);
  await c.commit();
  // Optional emails are never sent outside a loopback QA SMTP sink.
  try{await sendProductNotifications(c,uid,cid,result.insertId,first,wasIncomplete);}catch(err){console.warn('BULK189 product QA notifications failed',err instanceof Error?err.message:'Unknown');}
  return respond({message:'Product created',products:product},201);
 }catch(err){if(c)try{await c.rollback();}catch{}await cleanupFiles(written);return error(err);}finally{c?.release();}
}
export async function createProduct(req:NextRequest):Promise<Response>{
 const blocked=guard(req,true);if(blocked)return blocked;
 return createProductRecord(req);
}
export async function createSellerProduct(req:NextRequest):Promise<Response>{
 const blocked=sellerWriteGuard(req);if(blocked)return blocked;
 let actor:Awaited<ReturnType<typeof ownBearer>>;
 try{actor=await ownBearer(req);}catch{return respond({message:'Seller authentication temporarily unavailable'},503);}
 if(!actor)return respond({message:'Please sign in again.'},401);
 if(Number(actor.user.is_seller)!==1)return respond({message:'Seller account required'},403);
 return createProductRecord(req,actor.id);
}
export async function updateSellerProduct(req:NextRequest,rawId:string):Promise<Response>{
 const blocked=sellerWriteGuard(req);if(blocked)return blocked;
 let actor:Awaited<ReturnType<typeof ownBearer>>;
 try{actor=await ownBearer(req);}catch{return respond({message:'Seller authentication temporarily unavailable'},503);}
 if(!actor)return respond({message:'Please sign in again.'},401);
 if(Number(actor.user.is_seller)!==1)return respond({message:'Seller account required'},403);
 const productId=positive(rawId);if(!productId)return respond({message:'Invalid product id'},400);
 let parsed;try{parsed=await input(req);}catch(err){return respond({message:err instanceof Error?err.message:'Invalid upload'},400);}
 if(!parsed)return respond({message:'JSON or multipart/form-data required'},415);
 parsed.fields.user_id=actor.id;
 const checked=fields(parsed.fields);if(checked.message)return respond({message:checked.message},400);
 const pool=localAccountDatabase();if(!pool)return unavailable();let c:PoolConnection|undefined;let written:string[]=[];
 try{
  c=await pool.getConnection();await c.beginTransaction();
  const uid=actor.id;
  const [user]=await rows(c,'SELECT user_id,company_id,is_seller,is_company,member_role,status,is_delete FROM users WHERE user_id=? LIMIT 1 FOR UPDATE',[uid]);
  if(!user||Number(user.is_delete)!==0||Number(user.status)!==1||Number(user.is_seller)!==1||Number(user.is_company)!==1||![1,3].includes(Number(user.member_role))||!positive(user.company_id)){
   await c.rollback();return respond({message:'An eligible seller account is required'},403);
  }
  const [existing]=await rows(c,'SELECT product_id,title,slug,file_id,file_ids FROM products WHERE product_id=? AND user_id=? AND is_delete=0 LIMIT 1 FOR UPDATE',[productId,uid]);
  if(!existing){await c.rollback();return respond({message:'Product not found'},404);}
  const values={...checked.values};delete values.user_id;
  const keys=Object.keys(values);
  if(!keys.length){await c.rollback();return respond({message:'No product changes provided'},400);}
  const changes=keys.map(k=>`${k}=?`),args:V[]=keys.map(k=>values[k]);
  if(typeof values.title==='string'&&values.title!==String(existing.title)){
   changes.push('slug=?');args.push(await uniqueSlug(c,values.title,productId));
  }
  let nextFileId=positive(existing.file_id),nextFileIds=fileIds(existing.file_ids);
  if(nextFileIds===null){await c.rollback();return respond({message:'Product image list is invalid'},409);}
  if(parsed.uploads.length){
   if(nextFileIds.length+parsed.uploads.length>10){await c.rollback();return respond({message:'A product can have up to 10 images'},400);}
   written=await writeImages(parsed.uploads);
   const added:number[]=[];
   for(const file of parsed.uploads){const result=await exec(c,'INSERT INTO upload_images(uuid,file,created_at,updated_at) VALUES(?,?,NOW(),NOW())',[randomUUID(),file.filePath]);added.push(result.insertId);}
   nextFileIds=[...nextFileIds,...added];nextFileId=nextFileId??added[0]??null;
   changes.push('file_id=?','file_ids=?');args.push(nextFileId,nextFileIds.join(','));
  }
  await exec(c,`UPDATE products SET ${changes.join(',')},updated_at=NOW() WHERE product_id=? AND user_id=?`,[...args,productId,uid]);
  const product=await dbProduct(c,productId);await c.commit();
  return respond({message:'Product updated successfully',products:product});
 }catch(err){if(c)try{await c.rollback();}catch{}await cleanupFiles(written);return error(err);}finally{c?.release();}
}
async function statusChange(req:NextRequest,rawId:string,field:'status'|'is_approve'|'is_delete'):Promise<Response>{
 const blocked=guard(req,field==='is_approve');if(blocked)return blocked;
 const id=positive(rawId);if(!id)return respond({message:'Invalid product id'},400);
 const b=await json(req);if(!b)return respond({message:'Invalid JSON body'},400);
 if(Object.keys(b).length!==1||!(field in b)||flag(b[field])===null)return respond({message:field==='status'?'Invalid status. Use 1 (Active) or 0 (Deactive).':field==='is_approve'?'Invalid is_approve. Use 1 (Active) or 0 (Deactive).':'Invalid delete status. Use 1 (Active) or 0 (Deactive).'},400);
 const value=b[field] as number;const pool=localAccountDatabase();if(!pool)return unavailable();let c:PoolConnection|undefined;
 try{c=await pool.getConnection();await c.beginTransaction();
  const [existing]=await rows(c,'SELECT product_id,user_id,company_id FROM products WHERE product_id=? LIMIT 1 FOR UPDATE',[id]);
  if(!existing){await c.rollback();return respond({message:field==='is_delete'?'Products not found':'Product not found'},404);}
  await exec(c,`UPDATE products SET ${field}=?${field==='is_approve'?',approved_at='+ (value===1?'NOW()':'NULL'):''},updated_at=NOW() WHERE product_id=?`,[value,id]);
  const product=await dbProduct(c,id);await c.commit();
  if(field==='is_approve'&&value===1)try{await sendProductNotifications(c,Number(existing.user_id),Number(existing.company_id),id,false,false,true);}catch(err){console.warn('BULK189 approval QA email failed',err instanceof Error?err.message:'Unknown');}
  if(field==='status')return respond({message:'Status updated',products:product});
  if(field==='is_approve')return respond({message:'Product approved',products:product});
  return respond({message:'Products is removed',openEnquiries:product});
 }catch(err){if(c)try{await c.rollback();}catch{}return error(err);}finally{c?.release();}
}
export const productStatus=(req:NextRequest,id:string)=>statusChange(req,id,'status');
export const productApproval=(req:NextRequest,id:string)=>statusChange(req,id,'is_approve');
export const productDeleteStatus=(req:NextRequest,id:string)=>statusChange(req,id,'is_delete');
function fileIds(value:unknown):number[]|null{
 if(value===null||value===undefined||value==='')return [];
 if(typeof value!=='string')return null;
 const parts=value.split(',');if(parts.length>100)return null;
 const ids=parts.map(positive);return ids.some(n=>n===null)?null:ids as number[];
}
export async function appendImages(req:NextRequest,rawId:string):Promise<Response>{
 const blocked=guard(req);if(blocked)return blocked;const id=positive(rawId);if(!id)return respond({message:'Invalid product id'},400);
 if(!req.headers.get('content-type')?.includes('multipart/form-data'))return respond({message:'Image upload requires multipart/form-data'},415);
 if(Number(req.headers.get('content-length')??0)>55*1024*1024)return respond({message:'Upload too large'},413);
 let upload:Upload[];try{upload=await imageParts(await req.formData());}catch(err){return respond({message:err instanceof Error?err.message:'Invalid image upload'},400);}
 if(!upload.length)return respond({message:'No images provided'},400);
 const pool=localAccountDatabase();if(!pool)return unavailable();let c:PoolConnection|undefined;let written:string[]=[];
 try{c=await pool.getConnection();await c.beginTransaction();
  const [existing]=await rows(c,'SELECT file_id,file_ids FROM products WHERE product_id=? LIMIT 1 FOR UPDATE',[id]);
  if(!existing){await c.rollback();return respond({message:'Product not found'},404);}
  const old=fileIds(existing.file_ids);if(!old){await c.rollback();return respond({message:'Invalid product image list'},409);}
  if(old.length+upload.length>100){await c.rollback();return respond({message:'Too many product images'},400);}
  written=await writeImages(upload);
  const newer:number[]=[];for(const file of upload){const r=await exec(c,'INSERT INTO upload_images(uuid,file,created_at,updated_at) VALUES(?,?,NOW(),NOW())',[randomUUID(),file.filePath]);newer.push(r.insertId);}
  const all=[...old,...newer];const main=positive(existing.file_id)??all[0]??null;
  await exec(c,'UPDATE products SET file_id=?,file_ids=?,updated_at=NOW() WHERE product_id=?',[main,all.join(','),id]);
  const product=await dbProduct(c,id);await c.commit();return respond({message:'Images added successfully',product});
 }catch(err){if(c)try{await c.rollback();}catch{}await cleanupFiles(written);return error(err);}finally{c?.release();}
}
/** Only remove QA-owned files with a unique DB reference. Quarantine enables DB rollback restoration. */
export async function removeImage(req:NextRequest,rawId:string,rawImageId:string):Promise<Response>{
 const blocked=guard(req);if(blocked)return blocked;
 const id=positive(rawId),imageId=positive(rawImageId);if(!id||!imageId)return respond({message:'Invalid product/image ID'},400);
 const root=qaRoot();if(!root)return respond({message:'Isolated QA upload root required'},403);
 const pool=localAccountDatabase();if(!pool)return unavailable();let c:PoolConnection|undefined;let staged:{from:string;to:string}|null=null;let committed=false;
 try{
  c=await pool.getConnection();await c.beginTransaction();
  const [p]=await rows(c,'SELECT file_id,file_ids FROM products WHERE product_id=? LIMIT 1 FOR UPDATE',[id]);
  if(!p){await c.rollback();return respond({error:'Product not found'},404);}
  const current=fileIds(p.file_ids);if(!current){await c.rollback();return respond({message:'Invalid product image list'},409);}
  if(!current.includes(imageId)){await c.rollback();return respond({error:'Image not found in this product'},404);}
  const [entry]=await rows(c,'SELECT upload_image_id,file FROM upload_images WHERE upload_image_id=? LIMIT 1 FOR UPDATE',[imageId]);
  if(!entry){await c.rollback();return respond({error:'Image record not found'},404);}
  const filename=String(entry.file??'');if(!/^upload\/products\/si189-[0-9a-f]{32}\.(jpg|jpeg|png|webp)$/i.test(filename)){
   await c.rollback();return respond({message:'Cannot delete media outside BULK189 QA-owned storage'},409);
  }
  const [shared]=await rows(c,'SELECT product_id FROM products WHERE product_id<>? AND (file_id=? OR FIND_IN_SET(?,file_ids)>0) LIMIT 1',[id,imageId,imageId]);
  if(shared){await c.rollback();return respond({message:'Image used by another product'},409);}

  for(const [table,col] of productImageReferences){const found=await rows(c,`SELECT 1 AS used FROM ${table} WHERE ${col}=? LIMIT 1`,[imageId]);if(found.length){await c.rollback();return respond({message:'Image referenced outside product'},409);}}
  const absolute=resolve(root,filename),part=relative(root,absolute);
  if(!part||part.startsWith('..'+sep)||part==='..'||isAbsolute(part)){await c.rollback();return respond({message:'Invalid QA image path'},409);}
  try{const stat=await lstat(absolute);if(!stat.isFile()||stat.isSymbolicLink()){await c.rollback();return respond({message:'Unsafe media file'},409);}
   const to=absolute+'.qa-delete-'+randomUUID();await rename(absolute,to);staged={from:absolute,to};
  }catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
  const rest=current.filter(n=>n!==imageId);const currentMain=positive(p.file_id);const main=currentMain===imageId?(rest[0]??null):currentMain;
  await exec(c,'UPDATE products SET file_id=?,file_ids=?,updated_at=NOW() WHERE product_id=?',[main,rest.join(','),id]);
  await exec(c,'DELETE FROM upload_images WHERE upload_image_id=?',[imageId]);
  await c.commit();committed=true;
  if(staged)try{await unlink(staged.to);}catch(err){console.error('BULK189 media quarantine cleanup required',err instanceof Error?err.message:'unknown');}
  return respond({success:true,message:'Image removed successfully'});
 }catch(err){if(!committed&&c)try{await c.rollback();}catch{}if(staged&&!committed)try{await rename(staged.to,staged.from);}catch(e){console.error('BULK189 media restore failed',e instanceof Error?e.message:'unknown');}return error(err);
 }finally{c?.release();}
}

/** Seller-owned image removal for the QA-only account product editor. */
export async function removeSellerImage(req:NextRequest,rawId:string,rawImageId:string):Promise<Response>{
 const blocked=sellerWriteGuard(req);if(blocked)return blocked;
 let actor:Awaited<ReturnType<typeof ownBearer>>;
 try{actor=await ownBearer(req);}catch{return respond({message:'Seller authentication temporarily unavailable'},503);}
 if(!actor||Number(actor.user.is_seller)!==1)return respond({message:'Seller account required'},403);
 const id=positive(rawId),imageId=positive(rawImageId);if(!id||!imageId)return respond({message:'Invalid product/image ID'},400);
 const root=qaRoot();if(!root)return respond({message:'Isolated QA upload root required'},403);
 const pool=localAccountDatabase();if(!pool)return unavailable();let c:PoolConnection|undefined;let staged:{from:string;to:string}|null=null;let committed=false;
 try{
  c=await pool.getConnection();await c.beginTransaction();
  const [product]=await rows(c,'SELECT product_id,user_id,file_id,file_ids FROM products WHERE product_id=? AND user_id=? AND is_delete=0 LIMIT 1 FOR UPDATE',[id,actor.id]);
  if(!product){await c.rollback();return respond({message:'Product not found'},404);}
  const current=fileIds(product.file_ids);if(!current){await c.rollback();return respond({message:'Product image list is invalid'},409);}
  if(!current.includes(imageId)){await c.rollback();return respond({message:'Image not found in this product'},404);}
  const [entry]=await rows(c,'SELECT upload_image_id,file FROM upload_images WHERE upload_image_id=? LIMIT 1 FOR UPDATE',[imageId]);
  if(!entry){await c.rollback();return respond({message:'Image record not found'},404);}
  const filename=String(entry.file??'');
  if(!/^upload\/products\/si189-[0-9a-f]{32}\.(jpg|jpeg|png|webp)$/i.test(filename)){
   await c.rollback();return respond({message:'Cannot remove media outside isolated QA storage'},409);
  }
  const [shared]=await rows(c,'SELECT product_id FROM products WHERE product_id<>? AND (file_id=? OR FIND_IN_SET(?,file_ids)>0) LIMIT 1',[id,imageId,imageId]);
  if(shared){await c.rollback();return respond({message:'Image used by another product'},409);}
  for(const [table,col] of productImageReferences){
   const found=await rows(c,`SELECT 1 AS used FROM ${table} WHERE ${col}=? LIMIT 1`,[imageId]);
   if(found.length){await c.rollback();return respond({message:'Image referenced outside product'},409);}
  }
  const absolute=resolve(root,filename),part=relative(root,absolute);
  if(!part||part.startsWith('..'+sep)||part==='..'||isAbsolute(part)){
   await c.rollback();return respond({message:'Invalid QA image path'},409);
  }
  try{
   const stat=await lstat(absolute);
   if(!stat.isFile()||stat.isSymbolicLink()){
    await c.rollback();return respond({message:'Unsafe media file'},409);
   }
   const to=absolute+'.qa-delete-'+randomUUID();await rename(absolute,to);staged={from:absolute,to};
  }catch(err){if((err as NodeJS.ErrnoException).code!=='ENOENT')throw err;}
  const rest=current.filter((value)=>value!==imageId);
  const main=positive(product.file_id);
  await exec(c,'UPDATE products SET file_id=?,file_ids=?,updated_at=NOW() WHERE product_id=? AND user_id=?',[main===imageId?(rest[0]??null):main,rest.join(','),id,actor.id]);
  await exec(c,'DELETE FROM upload_images WHERE upload_image_id=?',[imageId]);
  await c.commit();committed=true;
  if(staged)try{await unlink(staged.to);}catch(err){console.error('BULK189 seller media quarantine cleanup required',err instanceof Error?err.message:'unknown');}
  return respond({success:true,message:'Product image removed successfully'});
 }catch(err){
  if(!committed&&c)try{await c.rollback();}catch{}
  if(staged&&!committed)try{await rename(staged.to,staged.from);}catch(e){console.error('BULK189 seller media restore failed',e instanceof Error?e.message:'unknown');}
  return error(err);
 }finally{c?.release();}
}
