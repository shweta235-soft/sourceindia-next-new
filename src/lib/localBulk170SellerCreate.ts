/** BULK170 Seller POST. Isolated QA create only; no mail, no production uploads.
 * Uses single MySQL transaction for user/company/category/upload metadata.
 * Files written before commit are removed on rollback. No React files touched.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {RowDataPacket,ResultSetHeader} from 'mysql2';
import type {PoolConnection} from 'mysql2/promise';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { join,resolve,isAbsolute,sep } from 'node:path';
import bcrypt from 'bcryptjs';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {adminFaqSameOrigin} from '@/lib/localAdminFaqAuth';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const reply=(data:Record<string,unknown>,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const err=(status:number,message:string)=>reply({message},status);
const intId=(x:string)=>/^[1-9]\d{0,14}$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null;
const attr=(x:unknown,max=255)=>typeof x==='string'&&x.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x)?x.trim():null;
const slug=(s:string)=>s.toLowerCase().trim().replace(/[^a-z0-9\s-]/g,'').replace(/\s+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'');
const emailValid=(s:string)=>s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const filesAllowed=['file','company_logo','sample_file_id','company_sample_ppt_file','company_video'];
const userStrings=['fname','lname','email','mobile','alternate_number','country_code','country','state','city','zipcode','address','products','user_company','website'];
const companyStrings=['core_activity','activity','company_location','company_meta_title','company_video_second','brief_company','designation','role'];
const numeric=['status','is_approve','is_trading','elcina_member','featured_company','is_star_seller','is_verified','is_complete','is_profile','is_company','is_intrest','request_admin','step','mode','payment_status'];
const extras=['password','categories','subcategory_ids'];
const permitted=new Set([...filesAllowed,...userStrings,...companyStrings,...numeric,...extras]);
const maxUpload=3*1024*1024;
function qa(){
 if(productionWritesEnabled())return true;
const host=(process.env.DB_HOST??'').trim().toLowerCase(),db=(process.env.DB_NAME??'').trim();return process.env.NODE_ENV!=='production'&&process.env.BULK170_SELLER_WRITES_ENABLED==='true'&&process.env.BULK170_QA_DATA_ACK==='I_ACCEPT_QA_WRITES'&&['localhost','127.0.0.1','::1'].includes(host)&&/(^|[_-])(qa|test|sandbox)([_-]|$)/i.test(db);}
function uploadRoot(){const raw=process.env.BULK170_QA_UPLOAD_ROOT;if(!raw||!isAbsolute(raw))return null;const root=resolve(raw),cwd=resolve(process.cwd());if(!root.split(/[\\/]/).filter(Boolean).some(x=>/^(qa|test|sandbox)(?:[-_].*)?$/i.test(x)))return null;if(root.length<12||root===resolve('/')||root===cwd||root===resolve(cwd,'public')||root===resolve(cwd,'upload')||root.startsWith(resolve(cwd,'public')+sep)||root.startsWith(resolve(cwd,'upload')+sep))return null;return root;}
function ids(input:unknown):number[]|null{if(input===undefined||input===null||input==='')return [];if(typeof input!=='string'||input.length>4000)return null;const values=input.split(',').map(v=>v.trim());if(values.length>100||values.some(v=>intId(v)===null))return null;return [...new Set(values.map(Number))];}
async function requestBody(req:NextRequest):Promise<{data:Record<string,unknown>,files:Record<string,File>}|null>{
 const declared=req.headers.get('content-length');if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>20*1024*1024))return null;
 const type=req.headers.get('content-type')??'';
 if(/^application\/json(?:;|$)/i.test(type)){
  let raw:string;try{raw=await req.text();}catch{return null;}if(raw.length>20000)return null;
  try{const data=JSON.parse(raw);return data&&typeof data==='object'&&!Array.isArray(data)?{data,files:{}}:null;}catch{return null;}
 }
 if(!/^multipart\/form-data(?:;|$)/i.test(type))return null;
 let form:FormData;try{form=await req.formData();}catch{return null;}
 const data:Record<string,unknown>={},files:Record<string,File>={};let bytes=0;
 for(const [key,v] of form){if(!permitted.has(key)||key in data||key in files)return null;
  if(typeof v==='string'){bytes+=v.length;if(bytes>20*1024*1024)return null;data[key]=v;}
  else{if(!filesAllowed.includes(key)||v.size>maxUpload||v.size<12)return null;bytes+=v.size;if(bytes>20*1024*1024)return null;files[key]=v;}}
 return {data,files};
}
async function parseUpload(f:File):Promise<{bytes:Buffer,ext:string}|null>{
 if(f.size<12||f.size>maxUpload)return null;let bytes:Buffer;try{bytes=Buffer.from(await f.arrayBuffer());}catch{return null;}
 if(bytes.length!==f.size)return null;let ext:string|null=null;
 if(f.type==='image/png'&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))ext='.png';
 if(f.type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)ext='.jpg';
 if(f.type==='image/webp'&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')ext='.webp';
 if(f.type==='application/pdf'&&bytes.toString('ascii',0,5)==='%PDF-')ext='.pdf';
 // No arbitrary video/ppt files: only verified images and PDF allowed in isolated QA.
 return ext?{bytes,ext}:null;
}
async function uniqueSlug(conn:PoolConnection,name:string){const base=slug(name);if(!base)return null;for(let i=0;i<100;i++){const candidate=i?base+'-'+i:base;const [existing]=await conn.query<RowDataPacket[]>(`SELECT company_id FROM company_info WHERE organization_slug=? LIMIT 1`,[candidate]);if(!existing.length)return candidate;}return null;}
export async function bulk170CreateSeller(req:NextRequest):Promise<Response>{
 const session=readAdminSession(req.cookies.get(adminSessionCookie)?.value),adminId=intId(String(session?.id??''));if(!adminId)return err(401,'Admin session required.');
 if(!adminFaqSameOrigin(req))return err(403,'Same-origin request required.');
 if(!qa())return err(403,'Seller writes disabled outside explicitly authorized isolated QA.');
 const body=await requestBody(req);if(!body)return err(400,'Invalid JSON/multipart request.');
 const {data,files}=body;if(Object.keys(data).some(k=>!permitted.has(k)||filesAllowed.includes(k)))return err(400,'Unexpected field.');
 const validated:Record<string,string|number>={};
 for(const key of userStrings){if(key in data){const value=attr(data[key],key==='products'||key==='address'?10000:255);if(value===null)return err(400,`Invalid field: ${key}`);validated[key]=value;}}
 for(const key of companyStrings){if(key in data){const value=attr(data[key],key==='brief_company'||key==='company_location'?10000:255);if(value===null)return err(400,`Invalid field: ${key}`);validated[key]=value;}}
 for(const key of numeric){if(key in data){const raw=String(data[key]);if(!/^\d{1,3}$/.test(raw)||Number(raw)>100)return err(400,`Invalid field: ${key}`);validated[key]=Number(raw);}}
 for(const key of ['fname','lname','email','user_company'])if(typeof validated[key]!=='string'||!validated[key])return err(400,`Missing ${key}.`);
 if(!emailValid(String(validated.email)))return err(400,'Invalid email format.');
 const password=attr(data.password,72);if(!password||password.length<8)return err(400,'A password (8-72 characters) is required.');
 const categoryIds=ids(data.categories),subcategoryIds=ids(data.subcategory_ids);if(categoryIds===null||subcategoryIds===null)return err(400,'Invalid category IDs.');
 const filesContent:Record<string,{bytes:Buffer,ext:string}>={};
 for(const [key,file] of Object.entries(files)){const checked=await parseUpload(file);if(!checked)return err(415,'QA uploads support verified image/PDF only, max 3 MiB each.');if(key==='company_video')return err(501,'Video uploads require a separately verified safe media pipeline.');filesContent[key]=checked;}
 const storage=Object.keys(filesContent).length?uploadRoot():null;if(Object.keys(filesContent).length&&!storage)return err(501,'Isolated QA upload storage not configured.');
 const db=localAccountDatabase();if(!db)return err(503,'Local database not configured.');
 const conn=await db.getConnection().catch(()=>null);if(!conn)return err(503,'QA database unavailable.');
 const saved:string[]=[];let active=false,committed=false;
 try{
  await conn.beginTransaction();active=true;
  const [admins]=await conn.query<RowDataPacket[]>(`SELECT admin_id FROM admins WHERE admin_id=? AND status=1 LIMIT 1`,[adminId]);if(!admins.length){await conn.rollback();active=false;return err(403,'Admin account inactive.');}
  const [dupe]=await conn.query<RowDataPacket[]>(`SELECT user_id FROM users WHERE email=? LIMIT 1`,[validated.email]);if(dupe.length){await conn.rollback();active=false;return err(409,'Email already exists.');}
  const orgSlug=await uniqueSlug(conn,String(validated.user_company));if(!orgSlug){await conn.rollback();active=false;return err(409,'Organization slug unavailable.');}
  // Required users columns have no database defaults. An admin-created
  // account has no verified email or confirmed payment at creation.
  validated.city ??= '';
  validated.address ??= '';
  validated.website ??= '';
  validated.products ??= '';
  validated.mode ??= 0;
  validated.payment_status ??= 1;
  validated.featured_company ??= 0;
  validated.is_intrest ??= 0;
  validated.request_admin ??= 0;
  const stored:Record<string,number>={};
  for(const [field,payload] of Object.entries(filesContent)){
   const dir=join(storage!,'sellers');await fs.mkdir(dir,{recursive:true});const filePath=join(dir,randomUUID()+payload.ext);
   await fs.writeFile(filePath,payload.bytes,{flag:'wx',mode:0o600});saved.push(filePath);
   const [result]=await conn.execute<ResultSetHeader>(`INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (?,?,NOW(),NOW())`,[randomUUID(),filePath]);stored[field]=result.insertId;
  }
  const compColumns=['uuid','organization_name','organization_slug','user_type','company_website','organizations_product_description','is_delete'];
  const compValues:(number|string|null)[]=[randomUUID(),validated.user_company,orgSlug,1,validated.website??null,validated.products??null,0];
  const optionalCompany:Record<string,string|number|null>={core_activity:validated.core_activity??null,activity:validated.activity??null,company_location:validated.company_location??null,company_meta_title:validated.company_meta_title??null,company_video_second:validated.company_video_second??null,brief_company:validated.brief_company??null,designation:validated.designation??null,role:validated.role??null,company_logo:stored.company_logo??null,sample_file_id:stored.sample_file_id??null,company_sample_ppt_file:stored.company_sample_ppt_file??null,is_star_seller:validated.is_star_seller??0,is_verified:validated.is_verified??0,featured_company:validated.featured_company??0};
  for(const [key,value] of Object.entries(optionalCompany)){compColumns.push(key);compValues.push(value);}
  const [company]=await conn.execute<ResultSetHeader>(`INSERT INTO company_info (${compColumns.map(x=>'`'+x+'`').join(',')},created_at,updated_at) VALUES (${compColumns.map(()=>'?').join(',')},NOW(),NOW())`,compValues);
  const hashed=await bcrypt.hash(password,10);
  const userColumns=['company_id','password','real_password','remember_token','is_seller','is_delete','status','is_approve','approve_date','elcina_member','is_complete','file_id','company_file_id'];
  const userValues:(string|number|null)[]=[company.insertId,hashed,'','',1,0,validated.status??1,validated.is_approve??1,Number(validated.is_approve??1)===1?new Date().toISOString().slice(0,19).replace('T',' '):null,validated.elcina_member??2,validated.is_complete??1,stored.file??0,stored.company_logo??null];
  userColumns.push('is_email_verify');
  userValues.push(0);
  for(const key of userStrings){if(key in validated){userColumns.push(key);userValues.push(validated[key]);}}
  for(const key of ['is_trading','featured_company','is_profile','is_company','is_intrest','request_admin','step','mode','payment_status'])if(key in validated){userColumns.push(key);userValues.push(validated[key]);}
  const [user]=await conn.execute<ResultSetHeader>(`INSERT INTO users (${userColumns.map(x=>'`'+x+'`').join(',')},created_at,updated_at) VALUES (${userColumns.map(()=>'?').join(',')},NOW(),NOW())`,userValues);
  const pairs=new Set<string>();
  for(const cat of categoryIds!){const [known]=await conn.query<RowDataPacket[]>(`SELECT category_id FROM categories WHERE category_id=? LIMIT 1`,[cat]);if(!known.length){await conn.rollback();active=false;return err(400,'Unknown category.');}pairs.add(cat+':0');}
  for(const sub of subcategoryIds!){const [related]=await conn.query<RowDataPacket[]>(`SELECT category AS category_id FROM sub_categories WHERE sub_category_id=? AND is_delete=0 LIMIT 1`,[sub]);if(!related.length){await conn.rollback();active=false;return err(400,'Unknown subcategory.');}pairs.add(Number(related[0].category_id)+':'+sub);}
  for(const pair of pairs){const [cat,sub]=pair.split(':').map(Number);await conn.execute<ResultSetHeader>(`INSERT INTO seller_categories (uuid,user_id,category_id,subcategory_id,created_at,updated_at) VALUES (?,?,?,?,NOW(),NOW())`,[randomUUID(),user.insertId,cat,sub||null]);}
  await conn.commit();active=false;committed=true;
  return reply({success:true,message:'Seller created successfully',user:{id:user.insertId,fname:validated.fname,lname:validated.lname,email:validated.email,company_id:company.insertId,is_seller:1},companyInfo:{id:company.insertId,organization_name:validated.user_company,organization_slug:orgSlug},notificationDelivery:'not_sent_qa_only'},201);
 }catch{if(active)try{await conn.rollback();}catch{}return err(503,'QA seller creation unavailable.');}
 finally{conn.release();if(!committed)for(const path of saved)try{await fs.unlink(path);}catch{}}
}
