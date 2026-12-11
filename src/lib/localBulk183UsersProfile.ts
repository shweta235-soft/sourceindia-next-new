/** BULK183 profile read/update: whitelisted account fields, optional QA-only upload storage and
 * transactional company/seller category updates. Never exposes password, OTP or auth tokens.
 */
import {productionWritesEnabled, productionAdminWriteGate} from '@/lib/sourceindiaProductionWrites';
import 'server-only';
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {randomBytes,randomUUID} from 'node:crypto';
import {resolve,join,sep,extname} from 'node:path';
import {mkdir,realpath,writeFile,unlink,readFile} from 'node:fs/promises';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {ownBearer,qaGate,reply,string,email,id,plain,sqlRows,sqlWrite,type Data} from '@/lib/localBulk183UsersCore';
import {deliverQaMail,qaSmtpReady,emailTemplate,adminEmail} from '@/lib/localBulk181EnquiriesMail';
const SELECT_USER=`SELECT user_id AS id,company_id,fname,lname,email,mobile,alternate_number,country_code,
 country,state,city,address,zipcode,website,products,is_seller,is_trading,elcina_member,
 user_company,file_id,company_file_id,is_approve,is_company,is_profile,is_complete,member_role,status,
 walkin_buyer,is_delete,created_at,updated_at FROM users WHERE user_id=? AND is_delete=0 LIMIT 1`;
const SELECT_COMPANY=`SELECT company_id AS id,organization_name,organization_slug,company_email,
 company_website,company_location,company_logo,company_sample_ppt_file,company_video,
 sample_file_id,core_activity,activity,user_category,brief_company,designation,
 company_video_second,organizations_product_description,is_delete,created_at,updated_at
 FROM company_info WHERE company_id=? AND is_delete=0 LIMIT 1`;
const readUser=async(c:PoolConnection,uid:number)=> (await sqlRows(c,SELECT_USER,[uid]))[0];
async function associatedFiles(c:PoolConnection,pk:unknown):Promise<{file:string}|null>{
 const fileId=id(pk);if(!fileId)return null;
 const [row]=await sqlRows(c,'SELECT file FROM upload_images WHERE upload_image_id=? LIMIT 1',[fileId]);
 return row?{file:String(row.file)}:null;
}
async function associatedNames(c:PoolConnection,uid:number){
 const rows=await sqlRows(c,`SELECT sc.category_id,sc.subcategory_id,c.name AS category_name,scat.name AS subcategory_name
 FROM seller_categories sc LEFT JOIN categories c ON c.category_id=sc.category_id
 LEFT JOIN sub_categories scat ON scat.sub_category_id=sc.subcategory_id WHERE sc.user_id=?`,[uid]);
 const names=(key:string)=>[...new Set(rows.map(r=>r[key]).filter(x=>typeof x==='string'&&x.length>0))].join(', ');
 return {sellerCategoryIds:[...new Set(rows.map(r=>Number(r.category_id)).filter(n=>n>0))].join(','),
  sellerSubCategoryIds:[...new Set(rows.map(r=>Number(r.subcategory_id)).filter(n=>n>0))].join(','),
  category_sell_names:names('category_name'),sub_category_names:names('subcategory_name')};
}
function normalRow(r:RowDataPacket):Record<string,unknown>{
 const o:Record<string,unknown>={};for(const [k,v] of Object.entries(r))if(k!=='constructor')o[k]=v;return o;
}
async function assembleProfile(c:PoolConnection,uid:number):Promise<Data|null>{
 const user=await readUser(c,uid);if(!user)return null;
 const result:Data=normalRow(user);
 result.file=await associatedFiles(c,user.file_id);result.company_file=await associatedFiles(c,user.company_file_id);
 for(const [field,userField,table,primary]of [['country_data','country','countries','country_id'],['state_data','state','states','state_id'],['city_data','city','cities','city_id']] as const){
  const v=id(user[userField]);const [row]=v?await sqlRows(c,`SELECT ${primary} AS id,name FROM ${table} WHERE ${primary}=? LIMIT 1`,[v]):[];
  result[field]=row?normalRow(row):null;
 }
 const companyId=id(user.company_id);const company=(companyId?(await sqlRows(c,SELECT_COMPANY,[companyId]))[0]:null);
 if(company){const info=normalRow(company);for(const [field,dbField] of [['companyLogo','company_logo'],['companySamplePptFile','company_sample_ppt_file'],['companyVideo','company_video'],['companySampleFile','sample_file_id']] as const){
   info[field]=await associatedFiles(c,company[dbField]);
  }
  for(const [rel,field,table,primary] of [['CoreActivity','core_activity','core_activities','core_activity_id'],['Activity','activity','activities','activity_id']] as const){
   const ref=id(company[field]);const [entry]=ref?await sqlRows(c,`SELECT ${primary} AS id,name FROM ${table} WHERE ${primary}=? LIMIT 1`,[ref]):[];
   info[rel]=entry?normalRow(entry):null;
  }
  Object.assign(info,await associatedNames(c,uid));result.company_info=info;
 }else result.company_info=null;
 return result;
}
export async function bulk183ProfileGet(req:NextRequest):Promise<Response>{
 let actor;try{actor=await ownBearer(req);}catch{return reply({message:'Authentication temporarily unavailable'},503);}
 if(!actor)return reply({message:'Unauthorized: No token provided'},401);
 const db=localAccountDatabase();if(!db)return reply({message:'Local database unavailable'},503);
 let conn:PoolConnection|undefined;
 try{conn=await db.getConnection();const profile=await assembleProfile(conn,actor.id);
  if(!profile)return reply({message:'User not found'},404);
  return reply({user:profile});
 }catch(err){console.error('BULK183 profile GET failed',err instanceof Error?err.message:'unknown');return reply({message:'Server error'},500);}finally{conn?.release();}
}

// QA upload storage must be isolated from live/public data. No symlink traversal accepted.
export function qaStorageRoot():string|null{
 const raw=(productionWritesEnabled()?(process.env.SOURCEINDIA_UPLOAD_ROOT??''):(process.env.BULK183_QA_UPLOAD_ROOT??'')).trim();if(!raw)return null;
 const root=resolve(raw),project=resolve(process.cwd());
 if(!productionWritesEnabled()&&!root.split(/[\\/]/).some(s=>/^(qa|test|sandbox)(?:[-_].*)?$/i.test(s)))return null;
 if(root===project||root===resolve(project,'public')||root===resolve(project,'upload')||root.startsWith(project+sep))return null;
 if(root.length<12||root===resolve('/'))return null;
 return root;
}
export type PreparedUpload={field:string;filename:string;destination:string;relative:string;bytes:Buffer};
const specs:Record<string,{extensions:string[];size:number}>={
 file:{extensions:['.jpg','.jpeg','.png','.webp'],size:5*1024*1024},
 company_logo:{extensions:['.jpg','.jpeg','.png','.webp'],size:5*1024*1024},
 sample_file_id:{extensions:['.jpg','.jpeg','.png','.webp','.pdf','.ppt','.pptx'],size:12*1024*1024},
 company_sample_ppt_file:{extensions:['.ppt','.pptx'],size:12*1024*1024},
};
function safeMagic(ext:string,b:Buffer){
 if(ext==='.jpg'||ext==='.jpeg')return b[0]===0xff&&b[1]===0xd8&&b[2]===0xff;
 if(ext==='.png')return b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(ext==='.webp')return b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';
 if(ext==='.pdf')return b.toString('ascii',0,5)==='%PDF-';
 if(ext==='.pptx')return b.toString('hex',0,4)==='504b0304';
 if(ext==='.ppt')return b.toString('hex',0,8)==='d0cf11e0a1b11ae1';
 return false;
}
export async function qaFiles(form:FormData):Promise<PreparedUpload[]>{
 const result:PreparedUpload[]=[];
 const root=qaStorageRoot();
 for(const [field,spec] of Object.entries(specs)){
  const entries=form.getAll(field);if(entries.length>1)throw Error('Too many attachments for '+field);
  const file=entries[0];if(!(file instanceof File)||(file.size===0&&!file.name))continue;
  if(!root)throw Error('File upload storage is not configured. Set SOURCEINDIA_UPLOAD_ROOT for uploads.');
  if(file.size===0||file.size>spec.size)throw Error('Invalid upload size for '+field);
  const ext=extname(file.name).toLowerCase();if(!spec.extensions.includes(ext))throw Error('Unsupported file type for '+field);
  const bytes=Buffer.from(await file.arrayBuffer());if(!safeMagic(ext,bytes))throw Error('Upload signature mismatch for '+field);
  const filename=`si183-${randomBytes(16).toString('hex')}${ext}`;
  result.push({field,filename,destination:join(root,'users',filename),relative:`upload/users/${filename}`,bytes});
 }
 return result;
}
export async function writeQaFiles(entries:PreparedUpload[]):Promise<string[]>{
 const root=qaStorageRoot();if(!root)throw Error('QA storage not configured');
 await mkdir(join(root,'users'),{recursive:true});
 const real=await realpath(join(root,'users'));if(!real.startsWith(root+sep))throw Error('QA storage path escaped allowed root');
 const created:string[]=[];
 try{for(const entry of entries){const dst=join(real,entry.filename);
   await writeFile(dst,entry.bytes,{flag:'wx',mode:0o600});created.push(dst);
  }
  return created;
 }catch(err){await Promise.all(created.map(async p=>{try{await unlink(p);}catch{}}));throw err;}
}
function toArray(v:unknown):number[]|null{
 if(v===undefined||v===null||v==='')return [];
 const a=typeof v==='string'?v.split(','):Array.isArray(v)?v:null;
 if(!a||a.length>120)return null;
 const parsed=a.map(id);if(parsed.some(n=>n===null))return null;
 return [...new Set(parsed as number[])];
}
async function replaceSellerCategories(c:PoolConnection,uid:number,categories:unknown,subcategories:unknown){
 const cat=toArray(categories),sub=toArray(subcategories);if(!cat||!sub)throw Error('Invalid categories/subcategory_ids');
 const targets=new Set<string>();
 for(const catId of cat){const [exists]=await sqlRows(c,'SELECT category_id FROM categories WHERE category_id=? AND is_delete=0 LIMIT 1',[catId]);if(!exists)throw Error('Category not found');targets.add(`${catId}:`);}
 for(const subId of sub){const [row]=await sqlRows(c,'SELECT category FROM sub_categories WHERE sub_category_id=? AND is_delete=0 LIMIT 1',[subId]);if(!row)throw Error('Subcategory not found');targets.add(`${Number(row.category)}:${subId}`);}
 const old=await sqlRows(c,'SELECT category_id,subcategory_id FROM seller_categories WHERE user_id=? FOR UPDATE',[uid]);
 const have=new Set(old.map(r=>`${Number(r.category_id)}:${r.subcategory_id===null?'':Number(r.subcategory_id)}`));
 for(const key of have)if(!targets.has(key)){
  const [catId,subId]=key.split(':');await sqlWrite(c,'DELETE FROM seller_categories WHERE user_id=? AND category_id=? AND subcategory_id <=> ?',[uid,Number(catId),subId?Number(subId):null]);
 }
 for(const key of targets)if(!have.has(key)){
  const [catId,subId]=key.split(':');await sqlWrite(c,'INSERT INTO seller_categories(uuid,user_id,category_id,subcategory_id,created_at,updated_at) VALUES (?,?,?,?,NOW(),NOW())',[randomUUID(),uid,Number(catId),subId?Number(subId):null]);
 }
}
function cleanedField(value:unknown,max=255){if(value===undefined)return undefined;if(value===null||value==='')return null;return string(value,max)??undefined;}
const userFields=['fname','lname','mobile','alternate_number','email','state','city','zipcode','address','website','products'] as const;
const companyFields=['organization_name','core_activity','activity','company_email','company_website','company_location','brief_company','designation','company_video_second','organizations_product_description'] as const;
function updateSql(table:string,primary:string,primaryValue:number,fields:Data,allowed:readonly string[]){
 const set:string[]=[],args:(number|string|null)[]=[];
 for(const key of allowed){if(!(key in fields))continue;
  const value=cleanedField(fields[key],['address','brief_company','organizations_product_description','products'].includes(key)?20000:255);
  if(value===undefined)throw Error('Invalid profile field '+key);
  if(key==='email'&&value!==null&&!email(value))throw Error('Invalid email');
  set.push(`${key}=?`);args.push(value);
 }
 if(!set.length)return null;
 set.push('updated_at=NOW()');args.push(primaryValue);
 return {sql:`UPDATE ${table} SET ${set.join(',')} WHERE ${primary}=?`,args};
}
export async function bulk183ProfilePost(req:NextRequest):Promise<Response>{
 const blocked=qaGate(req,{smtp:true});if(blocked)return blocked;
 const actor=await ownBearer(req);if(!actor)return reply({message:'Unauthorized: No token provided'},401);
 const db=localAccountDatabase();if(!db)return reply({message:'Local QA database unavailable'},503);
 let input:Data={},uploads:PreparedUpload[]=[];
 try{
  const mime=req.headers.get('content-type')?.toLowerCase()??'';
  if(mime.includes('multipart/form-data')){
   if(Number(req.headers.get('content-length')||0)>35*1024*1024)return reply({error:'Upload too large'},413);
   const f=await req.formData();for(const [k,v] of f.entries())if(typeof v==='string')input[k]=v;
   uploads=await qaFiles(f);
  }else if(mime.includes('application/json')){
   if(Number(req.headers.get('content-length')||0)>131072)return reply({error:'JSON too large'},413);
   const parsed:unknown=await req.json();if(!plain(parsed))return reply({error:'JSON object required'},400);input=parsed;
  }else return reply({error:'JSON or multipart body required'},415);
 }catch(err){return reply({error:err instanceof Error?err.message:'Malformed profile update'},400);}
 let conn:PoolConnection|undefined;let created:string[]=[];
 try{
  conn=await db.getConnection();await conn.beginTransaction();
  const [user]=await sqlRows(conn,SELECT_USER.replace('LIMIT 1','LIMIT 1 FOR UPDATE'),[actor.id]);
  if(!user){await conn.rollback();return reply({error:'User not found'},404);}
  const uid=actor.id,companyId=id(user.company_id);
  const [company]=companyId?await sqlRows(conn,SELECT_COMPANY.replace('LIMIT 1','LIMIT 1 FOR UPDATE'),[companyId]):[];
  if(!company){await conn.rollback();return reply({error:'User company not found'},409);}
  const userUpdate=updateSql('users','user_id',uid,input,userFields);
  if(userUpdate)await sqlWrite(conn,userUpdate.sql,userUpdate.args);
  if(Number(user.is_seller)===0){const buyerCompany:Data={};for(const f of ['company_website','user_category'])if(f in input)buyerCompany[f]=input[f];
   const update=updateSql('company_info','company_id',companyId!,buyerCompany,['company_website','user_category']);if(update)await sqlWrite(conn,update.sql,update.args);
  }
  const companyData:Data={};for(const f of companyFields)if(f in input)companyData[f]=input[f];
  if('organization_name' in companyData){const newName=string(companyData.organization_name,200);if(!newName)throw Error('Invalid organization name');
   const slug=newName.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,72)+'-'+randomBytes(4).toString('hex');
   companyData.organization_slug=slug;
  }
  const companyUpdate=updateSql('company_info','company_id',companyId!,companyData,[...companyFields,'organization_slug']);
  if(companyUpdate)await sqlWrite(conn,companyUpdate.sql,companyUpdate.args);
  if('categories' in input||'subcategory_ids' in input)await replaceSellerCategories(conn,uid,input.categories,input.subcategory_ids);
  if(uploads.length){created=await writeQaFiles(uploads);
   for(const uploaded of uploads){const file=await sqlWrite(conn,'INSERT INTO upload_images(uuid,file,created_at,updated_at) VALUES (?,?,NOW(),NOW())',[randomUUID(),uploaded.relative]);
    const key=uploaded.field==='file'?'file_id':uploaded.field==='company_logo'?'company_logo':uploaded.field;
    const table=key==='file_id'?'users':'company_info',primary=key==='file_id'?'user_id':'company_id';
    await sqlWrite(conn,`UPDATE ${table} SET ${key}=?,updated_at=NOW() WHERE ${primary}=?`,[file.insertId,key==='file_id'?uid:companyId!]);
   }
  }
  let redirectToMyProduct=false;
  if(Number(user.is_company)===0){await sqlWrite(conn,'UPDATE users SET is_company=1,updated_at=NOW() WHERE user_id=?',[uid]);redirectToMyProduct=true;}
  const [updated]=await sqlRows(conn,SELECT_USER,[uid]);
  const memberEmail=email(updated.email);if(!memberEmail)throw Error('Invalid member email');
  const templates:[number,string,Record<string,string>][]=[
   [32,memberEmail,{ADMIN_NAME:'Admin',COMPANY_NAME:String(company.organization_name||''),USER_FNAME:String(updated.fname||''),USER_LNAME:String(updated.lname||''),USER_EMAIL:memberEmail,USER_MOBILE:String(updated.mobile||''),USER_ADDRESS:String(updated.address||''),USER_TYPE:Number(user.is_seller)===1?'Seller':'Buyer'}],
   [33,memberEmail,{USER_FNAME:String(updated.fname||''),USER_LNAME:String(updated.lname||'')}]
  ];
  const messages:{to:string;subject:string;html:string}[]=[];
  const administrator=await adminEmail(conn);
  for(const [index,to,vars] of templates){const [exists]=await sqlRows(conn,'SELECT email_id FROM emails WHERE email_id=? LIMIT 1',[index]);if(!exists)continue;
   const tpl=await emailTemplate(conn,index,vars,'Profile updated');messages.push({to:index===32?administrator:to,subject:tpl.subject,html:tpl.html});
  }
  if(Number(user.is_seller)===0&&Number(user.is_approve)===0){
   const date=new Date().toISOString().slice(0,19).replace('T',' ');const vars={USER_FNAME:`${updated.fname} ${updated.lname}`,USER_EMAIL:memberEmail,USER_TYPE:'Buyer',DATE_TIME:date};
   for(const [index,to] of [[109,memberEmail],[108,administrator]] as const){const [exists]=await sqlRows(conn,'SELECT email_id FROM emails WHERE email_id=?',[index]);if(!exists)continue;
    const tpl=await emailTemplate(conn,index,vars,'Approval pending');messages.push({to,subject:tpl.subject,html:tpl.html});
   }
  }
  // QA mail sink receives all notifications. Transaction rolls back if a required delivery fails.
  if(!qaSmtpReady())throw Error('QA SMTP sink unavailable');
  for(const msg of messages)await deliverQaMail(msg);
  const profile=await assembleProfile(conn,uid);
  await conn.commit();return reply({message:'Profile updated successfully',user:profile,redirectToMyProduct});
 }catch(err){if(conn)try{await conn.rollback();}catch{};
  await Promise.all(created.map(async p=>{try{await unlink(p);}catch{}}));
  console.error('BULK183 profile update failed',err instanceof Error?err.message:'unknown');return reply({error:'Profile update failed'},500);
 }finally{conn?.release();}
}
export async function bulk183QaFileGet(req:NextRequest,name:string):Promise<Response>{
 const root=qaStorageRoot();if(!root||!/^si183-[a-f0-9]{32}\.(?:jpg|jpeg|png|webp|pdf|ppt|pptx)$/.test(name))return new Response(null,{status:404});
 try{const p=join(root,'users',name),r=await realpath(p);if(!r.startsWith(root+sep))return new Response(null,{status:404});
  const bytes=await readFile(r);if(bytes.length>12*1024*1024)return new Response(null,{status:404});
  const ext=extname(name).toLowerCase();const contentType=ext==='.png'?'image/png':ext==='.webp'?'image/webp':ext==='.jpg'||ext==='.jpeg'?'image/jpeg':ext==='.pdf'?'application/pdf':ext==='.pptx'?'application/vnd.openxmlformats-officedocument.presentationml.presentation':'application/vnd.ms-powerpoint';
  return new Response(new Uint8Array(bytes),{headers:{'Content-Type':contentType,'Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline'}});
 }catch{return new Response(null,{status:404});}
}
