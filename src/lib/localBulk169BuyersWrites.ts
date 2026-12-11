/** BULK169 — Buyers Part 2, native writes. Original Express: buyerController.js.
 * No access to React source. Writes require local isolated QA DB and admin auth.
 * User credentials must never be returned or persisted as plaintext.
 * Image files are accepted for QA create ONLY into explicit isolated QA storage.
 * Hard delete refuses rows with existing image/dependent records; manual deletion
 * or cleanup of unrelated files is intentionally never performed.
 */
import type { NextRequest } from 'next/server';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { randomUUID, randomBytes } from 'node:crypto';
import { productionWritesEnabled } from '@/lib/sourceindiaProductionWrites';
import { promises as fs } from 'node:fs';
import { isAbsolute, resolve, join, sep } from 'node:path';
import bcrypt from 'bcryptjs';
import { adminSessionCookie, readAdminSession } from '@/lib/adminSession';
import { adminFaqSameOrigin } from '@/lib/localAdminFaqAuth';
import { localAccountDatabase } from '@/lib/localAccountDatabase';

const respond=(body:Record<string,unknown>,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const fail=(status:number,message:string)=>respond({message},status);
const id=(raw:string)=>/^[1-9]\d{0,14}$/.test(raw)&&Number.isSafeInteger(Number(raw))?Number(raw):null;
const maxRequest=8*1024*1024;
const maxImage=3*1024*1024;
const allowedInput=['fname','lname','email','mobile','alternate_number','country_code','country','state','city','zipcode','address','user_company','website','products','is_trading','elcina_member','user_category'];
const inputSet=new Set([...allowedInput,'password','file','company_file']);
const userFields=['fname','lname','email','mobile','alternate_number','country_code','country','state','city','zipcode','address','user_company','website','products','is_trading'];
const companyFields:Record<string,string>={user_company:'organization_name',website:'company_website',products:'organizations_product_description',user_category:'user_category'};
const binaryFlags=new Set(['is_trading']);
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str=(val:unknown,max=255)=>typeof val==='string'&&val.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(val)?val.trim():null;
const slug=(name:string)=>name.toLowerCase().trim().replace(/[^a-z0-9\s-]/g,'').replace(/\s+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'');
const envQA=()=>{
 if (productionWritesEnabled()) return true;
 const host=(process.env.DB_HOST??'').trim().toLowerCase();
 const name=(process.env.DB_NAME??'').trim();
 return process.env.NODE_ENV!=='production'&&process.env.BULK169_BUYER_WRITES_ENABLED==='true'
  &&process.env.BULK169_QA_DATA_ACK==='I_ACCEPT_QA_WRITES'
  &&['localhost','127.0.0.1','::1'].includes(host)
  &&/(^|[_-])(qa|test|sandbox)([_-]|$)/i.test(name);
};
const auth=(req:NextRequest)=>{
 const session=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
 const adminId=String(session?.id??'');
 return id(adminId);
};
function qaStorageRoot(){
 const configured=productionWritesEnabled()?process.env.SOURCEINDIA_UPLOAD_ROOT:process.env.BULK169_QA_UPLOAD_ROOT;
 if(!configured||!isAbsolute(configured))return null;
 const root=resolve(configured);
 // Explicit QA path, never the project root / upload / public and never their subtrees.
 const pieces=root.split(/[\\/]/).filter(Boolean);
 if(!productionWritesEnabled()&&!pieces.some(x=>/^(qa|test|sandbox)(?:[-_].*)?$/i.test(x)))return null;
 const cwd=resolve(process.cwd());
 if(root===cwd||root===resolve(cwd,'public')||root===resolve(cwd,'upload')||root.startsWith(resolve(cwd,'public')+sep)||root.startsWith(resolve(cwd,'upload')+sep))return null;
 if(root===resolve('/')||root.length<12)return null;
 return root;
}
const safeAdmin=async (conn:PoolConnection,adminId:number)=>{
 const [rows]=await conn.query<RowDataPacket[]>(`SELECT admin_id FROM admins WHERE admin_id=? AND status=1 LIMIT 1`,[adminId]);
 return rows.length>0;
};
const parseBody=async(req:NextRequest):Promise<{fields:Record<string,unknown>,images:Record<string,File>}|null>=>{
 const declared=req.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>maxRequest))return null;
 const ctype=req.headers.get('content-type')||'';
 if(/^application\/json(?:;|$)/i.test(ctype)){
  let text:string;try{text=await req.text();}catch{return null;}
  if(text.length>maxRequest)return null;
  try{const value=JSON.parse(text);return value&&typeof value==='object'&&!Array.isArray(value)?{fields:value,images:{}}:null;}catch{return null;}
 }
 if(/^multipart\/form-data(?:;|$)/i.test(ctype)){
  let form:FormData;try{form=await req.formData();}catch{return null;}
  const fields:Record<string,unknown>={};const images:Record<string,File>={};let size=0;
  for(const [key,value] of form){
   if(!inputSet.has(key)||Object.prototype.hasOwnProperty.call(fields,key)||Object.prototype.hasOwnProperty.call(images,key))return null;
   if(typeof value==='string'){size+=value.length;if(size>maxRequest)return null;fields[key]=value;}
   else{if(!['file','company_file'].includes(key)||value.size>maxImage||value.size<12)return null;size+=value.size;if(size>maxRequest)return null;images[key]=value;}
  }
  return {fields,images};
 }
 return null;
};
function normalize(fields:Record<string,unknown>,create:boolean):Record<string,string|number>|null{
 if(Object.keys(fields).some(k=>!inputSet.has(k)||k==='file'||k==='company_file'))return null;
 const out:Record<string,string|number>={};
 for(const [key,value] of Object.entries(fields)){
  if(value===undefined||value===null)return null;
  if(binaryFlags.has(key)){
   if(value!==0&&value!==1&&value!=='0'&&value!=='1')return null;
   out[key]=Number(value);
  }else if(key==='elcina_member'){
   if(![1,2,3,'1','2','3'].includes(value as string|number))return null;
   out[key]=Number(value);
  }else{
   const v=str(value,key==='address'||key==='products'?10000:key==='email'?254:255);
   if(v===null)return null;out[key]=v;
  }
 }
 if(create){
  for(const key of ['fname','lname','email','password','user_company','city','address'])if(typeof out[key]!=='string'||!out[key])return null;
  if(typeof out.password!=='string'||out.password.length<8||out.password.length>72)return null;
 }
 if('email' in out&&!emailPattern.test(String(out.email)))return null;
 if('user_company' in out&&!slug(String(out.user_company)))return null;
 return out;
}
// QA files must be genuine small PNG/JPEG/WebP; no user-supplied filename is trusted.
async function validImage(file:File):Promise<{buffer:Buffer,extension:string}|null>{
 if(file.size<12||file.size>maxImage)return null;
 let b:Buffer;try{b=Buffer.from(await file.arrayBuffer());}catch{return null;}
 if(b.length!==file.size)return null;
 let extension:string|null=null;
 if(file.type==='image/jpeg'&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)extension='.jpg';
 if(file.type==='image/png'&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))extension='.png';
 if(file.type==='image/webp'&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')extension='.webp';
 return extension?{buffer:b,extension}:null;
}
async function uniqueSlug(conn:PoolConnection,name:string,exceptCompany?:number){
 const base=slug(name);if(!base)return null;
 for(let n=0;n<100;n++){
  const candidate=n?`${base}-${n}`:base;
  const [found]=await conn.query<RowDataPacket[]>(`SELECT company_id FROM company_info WHERE organization_slug=? LIMIT 1`,[candidate]);
  if(!found.length||Number(found[0].company_id)===exceptCompany)return candidate;
 }
 return null;
}
async function getBuyer(conn:PoolConnection,buyerId:number){
 const [rows]=await conn.query<RowDataPacket[]>(`SELECT user_id AS id,company_id,file_id,company_file_id,is_delete FROM users WHERE user_id=? AND is_seller=0 LIMIT 1 FOR UPDATE`,[buyerId]);
 return rows[0]??null;
}
const readOnlyBuyer=async(conn:PoolConnection,buyerId:number)=>{
 const [rows]=await conn.query<RowDataPacket[]>(`SELECT user_id AS id,fname,lname,email,mobile,company_id,is_delete,is_seller,updated_at FROM users WHERE user_id=? LIMIT 1`,[buyerId]);
 return rows[0]??null;
};

export async function bulk169CreateBuyer(req:NextRequest):Promise<Response>{
 const adminId=auth(req);if(adminId===null)return fail(401,'Admin session required.');
 if(!adminFaqSameOrigin(req))return fail(403,'Same-origin request required.');
 if(!envQA())return fail(403,'Buyer writes require an explicitly authorized isolated QA database.');
 const storage=qaStorageRoot();if(!storage)return fail(501,'Isolated QA upload storage is not configured.');
 const body=await parseBody(req);if(!body)return fail(400,'Invalid JSON/multipart payload.');
 const data=normalize(body.fields,true);if(!data)return fail(400,'Invalid buyer fields.');
 if(!body.images.file||!body.images.company_file)return fail(400,'Both profile and company images are required.');
 const profile=await validImage(body.images.file),logo=await validImage(body.images.company_file);
 if(!profile||!logo)return fail(415,'Unsupported image (use PNG, JPEG or WebP up to 3 MiB each).');
 const db=localAccountDatabase();if(!db)return fail(503,'Local database not configured.');
 const conn=await db.getConnection().catch(()=>null);if(!conn)return fail(503,'QA database unavailable.');
 const written:string[]=[];let active=false,committed=false;
 try{
  await conn.beginTransaction();active=true;
  if(!await safeAdmin(conn,adminId)){await conn.rollback();active=false;return fail(403,'Admin account not active.');}
  const [existing]=await conn.query<RowDataPacket[]>(`SELECT user_id FROM users WHERE email=? LIMIT 1`,[data.email]);
  if(existing.length){await conn.rollback();active=false;return fail(409,'Email is already in use.');}
  const organization=await uniqueSlug(conn,String(data.user_company));
  if(!organization){await conn.rollback();active=false;return fail(409,'Unique organization slug unavailable.');}
  // Place files under explicit isolated root, not production public/upload trees.
  const folder=join(storage,'users');await fs.mkdir(folder,{recursive:true});
  const storedIds:number[]=[];
  for(const f of [profile,logo]){
   const name='si183-'+randomBytes(16).toString('hex')+f.extension;
   const absolute=join(folder,name);
   await fs.writeFile(absolute,f.buffer,{flag:'wx',mode:0o600});written.push(absolute);
   const [out]=await conn.execute<ResultSetHeader>(`INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (?,?,NOW(),NOW())`,[randomUUID(),absolute]);
   storedIds.push(out.insertId);
  }
  const [co]=await conn.execute<ResultSetHeader>(`INSERT INTO company_info (uuid,organization_name,organization_slug,company_website,organizations_product_description,company_logo,user_category,is_delete,created_at,updated_at) VALUES (?,?,?,?,?,?,?,0,NOW(),NOW())`,
   [randomUUID(),data.user_company,organization,data.website??null,data.products??null,storedIds[1],data.user_category??null]);
  const hashed=await bcrypt.hash(String(data.password),10);
  // Match the buyer registration defaults even under strict SQL mode. These
  // flags stay server-owned and cannot be supplied through the form.
  const registration={
   mode:0,payment_status:0,is_email_verify:0,featured_company:0,is_intrest:0,request_admin:0,
  };
  const detail:{cols:string[],vals:(string|number|null)[]}={cols:['company_id','file_id','company_file_id','password','real_password','remember_token','is_seller','is_delete','status','is_approve','elcina_member','is_complete'],vals:[co.insertId,storedIds[0],storedIds[1],hashed,'','',0,0,1,1,Number(data.elcina_member??2),1]};
  detail.cols.push(...Object.keys(registration));
  detail.vals.push(...Object.values(registration));
  // Both optional form fields are NOT NULL in users.
  const fields:Record<string,string|number>={website:'',products:'',...data};
  for(const key of userFields){if(key in fields){detail.cols.push(key);detail.vals.push(fields[key]);}}
  // NOW() is static, never supplied by the caller.
  const cols=detail.cols.map(x=>'`'+x+'`').join(',');
  const vals=detail.vals.map(()=>'?').join(',');
  const [user]=await conn.execute<ResultSetHeader>(`INSERT INTO users (${cols},created_at,updated_at) VALUES (${vals},NOW(),NOW())`,detail.vals);
  const publicBuyer=await readOnlyBuyer(conn,user.insertId);
  await conn.commit();active=false;committed=true;
  return respond({message:'Buyer created successfully',user:publicBuyer,companyInfo:{id:co.insertId,organization_name:data.user_company,organization_slug:organization},assetDelivery:'isolated_qa_only'},201);
 }catch{
  if(active){try{await conn.rollback();}catch{}}
  return fail(503,'QA buyer creation unavailable.');
 }finally{
  conn.release();
  if(!committed){for(const f of written)try{await fs.unlink(f);}catch{}}
 }
}

// BULK201: isolated QA image replacement. Never delete legacy files or image rows.
// Existing image assets may be referenced by other accounts and must not be removed here.
async function bulk201ReplaceImages(
 conn:PoolConnection,buyerId:number,companyId:number|null,
 images:Record<string,{buffer:Buffer,extension:string}>,storage:string,written:string[]
):Promise<void>{
 const directory=join(storage,'users');
 await fs.mkdir(directory,{recursive:true});
 const actualRoot=await fs.realpath(storage),actualDir=await fs.realpath(directory);
 const qaSegments=actualRoot.split(/[\\/]/).filter(Boolean);
 if((!productionWritesEnabled()&&!qaSegments.some(part=>/^(qa|test|sandbox)(?:[-_].*)?$/i.test(part))) || !actualDir.startsWith(actualRoot+sep)){
  throw new Error('QA image storage path invalid');
 }
 for(const field of ['file','company_file'] as const){
  const image=images[field];if(!image)continue;
  const target=join(actualDir,'si183-'+randomBytes(16).toString('hex')+image.extension);
  await fs.writeFile(target,image.buffer,{flag:'wx',mode:0o600});written.push(target);
  const [created]=await conn.execute<ResultSetHeader>(
   'INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (?,?,NOW(),NOW())',
   [randomUUID(),target]);
  const column=field==='file'?'file_id':'company_file_id';
  await conn.execute<ResultSetHeader>(`UPDATE users SET ${column}=?,updated_at=NOW() WHERE user_id=? AND is_seller=0`,[created.insertId,buyerId]);
  if(field==='company_file'&&companyId){
   await conn.execute<ResultSetHeader>(
    'UPDATE company_info SET company_logo=?,updated_at=NOW() WHERE company_id=?',
    [created.insertId,companyId]);
  }
 }
}

export async function bulk169UpdateBuyer(req:NextRequest,rawId:string):Promise<Response>{
 const adminId=auth(req);if(adminId===null)return fail(401,'Admin session required.');
 if(!adminFaqSameOrigin(req))return fail(403,'Same-origin request required.');
 if(!envQA())return fail(403,'Buyer writes require an explicitly authorized isolated QA database.');
 const buyerId=id(rawId);if(buyerId===null)return fail(400,'Invalid buyer ID.');
 const body=await parseBody(req);if(!body)return fail(400,'Invalid JSON/multipart payload.');
 const replacements:Record<string,{buffer:Buffer,extension:string}>={};
 for(const field of ['file','company_file'] as const){
  const incoming=body.images[field];if(!incoming)continue;
  const image=await validImage(incoming);
  if(!image)return fail(415,'Unsupported image (use PNG, JPEG or WebP up to 3 MiB each).');
  replacements[field]=image;
 }
 const storage=Object.keys(replacements).length?qaStorageRoot():null;
 if(Object.keys(replacements).length&&!storage)return fail(403,'Isolated QA upload storage is required.');
 const data=normalize(body.fields,false);
 if(!data||(!Object.keys(data).length&&!Object.keys(replacements).length))return fail(400,'Invalid or empty buyer update.');

 if('password' in data)return fail(400,'Password changes are not supported by this admin route.');
 const db=localAccountDatabase();if(!db)return fail(503,'Local database not configured.');
 const conn=await db.getConnection().catch(()=>null);if(!conn)return fail(503,'QA database unavailable.');
 const written:string[]=[];let active=false,committed=false;
 try{
  await conn.beginTransaction();active=true;
  if(!await safeAdmin(conn,adminId)){await conn.rollback();active=false;return fail(403,'Admin account not active.');}
  const buyer=await getBuyer(conn,buyerId);
  if(!buyer){await conn.rollback();active=false;return fail(404,'Buyer not found');}
  if('email' in data){const [existing]=await conn.query<RowDataPacket[]>(`SELECT user_id FROM users WHERE email=? AND user_id<>? LIMIT 1`,[data.email,buyerId]);if(existing.length){await conn.rollback();active=false;return fail(409,'Email is already in use.');}}
  const keys=Object.keys(data).filter(x=>userFields.includes(x));
  if(keys.length)await conn.execute<ResultSetHeader>(`UPDATE users SET ${keys.map(x=>'`'+x+'`=?').join(',')},updated_at=NOW() WHERE user_id=? AND is_seller=0`,[...keys.map(x=>data[x]),buyerId]);
  if(buyer.company_id){
   const comp=Object.entries(companyFields).filter(([src])=>src in data);
   if(comp.length){
    const parts=comp.map(([,col])=>'`'+col+'`=?');const vals:(string|number|null)[]=comp.map(([src])=>data[src]);
    if('user_company' in data){const unique=await uniqueSlug(conn,String(data.user_company),Number(buyer.company_id));if(!unique){await conn.rollback();active=false;return fail(409,'Unique organization slug unavailable.');}parts.push('organization_slug=?');vals.push(unique);}
    await conn.execute<ResultSetHeader>(`UPDATE company_info SET ${parts.join(',')},updated_at=NOW() WHERE company_id=?`,[...vals,Number(buyer.company_id)]);
   }
  }
  if(Object.keys(replacements).length&&storage){
   await bulk201ReplaceImages(conn,buyerId,Number(buyer.company_id)>0?Number(buyer.company_id):null,replacements,storage,written);
  }
  const publicBuyer=await readOnlyBuyer(conn,buyerId);
  await conn.commit();active=false;committed=true;
  return respond({message:'Buyer updated successfully',user:publicBuyer});
 }catch{if(active)try{await conn.rollback();}catch{}return fail(503,'QA buyer update unavailable.');}
 finally{
  conn.release();
  if(!committed){for(const path of written)try{await fs.unlink(path);}catch{}}
 }
}

export async function bulk169DeleteBuyer(req:NextRequest,rawId:string):Promise<Response>{
 const adminId=auth(req);if(adminId===null)return fail(401,'Admin session required.');
 if(!adminFaqSameOrigin(req))return fail(403,'Same-origin request required.');
 if(!envQA())return fail(403,'Buyer writes require an explicitly authorized isolated QA database.');
 const buyerId=id(rawId);if(buyerId===null)return fail(400,'Invalid buyer ID.');
 const db=localAccountDatabase();if(!db)return fail(503,'Local database not configured.');
 const conn=await db.getConnection().catch(()=>null);if(!conn)return fail(503,'QA database unavailable.');
 let active=false;
 try{
  await conn.beginTransaction();active=true;
  if(!await safeAdmin(conn,adminId)){await conn.rollback();active=false;return fail(403,'Admin account not active.');}
  const buyer=await getBuyer(conn,buyerId);
  if(!buyer){await conn.rollback();active=false;return fail(404,'Buyer not found');}
  // Never remove production files, upload metadata, or a company shared with others.
  if(Number(buyer.file_id)>0||Number(buyer.company_file_id)>0||Number(buyer.company_id)>0){await conn.rollback();active=false;return fail(409,'Buyer has related company/images; hard delete safely blocked.');}
  const [relationships]=await conn.query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM buyer_sourcing_interests WHERE user_id=?`,[buyerId]);
  if(Number(relationships[0]?.n)>0){await conn.rollback();active=false;return fail(409,'Buyer has dependent records; hard delete safely blocked.');}
  const [out]=await conn.execute<ResultSetHeader>(`DELETE FROM users WHERE user_id=? AND is_seller=0 AND (company_id IS NULL OR company_id=0) AND (file_id IS NULL OR file_id=0) AND (company_file_id IS NULL OR company_file_id=0)`,[buyerId]);
  if(!out.affectedRows){await conn.rollback();active=false;return fail(409,'Buyer is not eligible for safe hard delete.');}
  await conn.commit();active=false;
  return respond({message:'Buyer deleted successfully'});
 }catch{if(active)try{await conn.rollback();}catch{}return fail(503,'QA buyer deletion unavailable.');}
 finally{conn.release();}
}

export async function bulk169BuyerDeleteStatus(req:NextRequest,rawId:string):Promise<Response>{
 const adminId=auth(req);if(adminId===null)return fail(401,'Admin session required.');
 if(!adminFaqSameOrigin(req))return fail(403,'Same-origin request required.');
 if(!envQA())return fail(403,'Buyer writes require an explicitly authorized isolated QA database.');
 const buyerId=id(rawId);if(buyerId===null)return fail(400,'Invalid buyer ID.');
 const body=await parseBody(req);if(!body||Object.keys(body.images).length)return fail(400,'Invalid JSON body.');
 if(Object.keys(body.fields).length!==1||!Object.prototype.hasOwnProperty.call(body.fields,'is_delete')||![0,1].includes(body.fields.is_delete as number))return fail(400,'Invalid delete status. Use 1 or 0.');
 const db=localAccountDatabase();if(!db)return fail(503,'Local database not configured.');
 const conn=await db.getConnection().catch(()=>null);if(!conn)return fail(503,'QA database unavailable.');
 let active=false;
 try{
  await conn.beginTransaction();active=true;
  if(!await safeAdmin(conn,adminId)){await conn.rollback();active=false;return fail(403,'Admin account not active.');}
  const buyer=await getBuyer(conn,buyerId);
  if(!buyer){await conn.rollback();active=false;return fail(404,'Buyer not found');}
  await conn.execute<ResultSetHeader>(`UPDATE users SET is_delete=?,updated_at=NOW() WHERE user_id=? AND is_seller=0`,[body.fields.is_delete as number,buyerId]);
  const publicBuyer=await readOnlyBuyer(conn,buyerId);
  await conn.commit();active=false;
  return respond({message:'Buyer is removed',buyers:publicBuyer});
 }catch{if(active)try{await conn.rollback();}catch{}return fail(503,'QA buyer delete-status unavailable.');}
 finally{conn.release();}
}
