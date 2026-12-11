/** BULK152 Sub Categories (Part 2/2). Original Express source: subCategoryController.js.
 * Mutations use BULK151 QA-only gate and cannot execute against production database.
 */
import {productionWritesEnabled, productionAdminWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {randomUUID} from 'node:crypto';
import {lstat,mkdir,realpath,rename,writeFile,unlink} from 'node:fs/promises';
import {productImageReferences} from '@/lib/productImageReferences';
import {join,resolve,isAbsolute,relative} from 'node:path';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {qaRoot,subCategoriesQaGate} from '@/lib/localBulk151SubCategories';

const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=()=>json({error:'Local database unavailable'},503);
const validId=(v:string)=>/^[1-9]\d{0,14}$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;
interface Sub extends RowDataPacket{id:number;uuid:string;name:string;slug:string|null;category:number;file_id:number|null;status:number;is_delete:number;created_at:Date|null;updated_at:Date|null;}
const projection='sub_category_id AS id,uuid,name,slug,category,file_id,status,is_delete,created_at,updated_at';
const select=`SELECT ${projection} FROM sub_categories WHERE sub_category_id=? LIMIT 1`;
const slug=(name:string)=>name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g,'').trim().replace(/\s+/g,'-').replace(/-+/g,'-');
async function qaTransaction<T>(work:(c:PoolConnection)=>Promise<T>):Promise<T>{
 const db=localAccountDatabase();if(!db)throw Error('NO_DB');const c=await db.getConnection();
 try{await c.beginTransaction();const result=await work(c);await c.commit();return result;}
 catch(e){await c.rollback().catch(()=>{});throw e;}finally{c.release();}
}
function storageRoot(){
 const path=productionWritesEnabled()?process.env.SOURCEINDIA_UPLOAD_ROOT:process.env.SOURCEINDIA_SUBCATEGORIES_QA_STORAGE_ROOT;
 if(!path||!isAbsolute(path))return null;
 const abs=resolve(path);
 return (productionWritesEnabled()||/(^|[\\/])(qa|test|sandbox)([\\/]|$)/i.test(abs))?abs:null;
}
const formats:Record<string,string>={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp'};
function imageExt(file:File,bytes:Uint8Array){
 const ext=file.name.split('.').pop()?.toLowerCase()??'';
 if(!Object.hasOwn(formats,ext)||file.type.toLowerCase()!==formats[ext]||bytes.length<12||bytes.length>2_097_152)return null;
 const png=[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
 const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 const gif=['GIF87a','GIF89a'].includes(String.fromCharCode(...bytes.subarray(0,6)));
 const webp=String.fromCharCode(...bytes.subarray(0,4))==='RIFF'&&String.fromCharCode(...bytes.subarray(8,12))==='WEBP';
 const valid=ext==='png'?png:(ext==='jpg'||ext==='jpeg')?jpg:ext==='gif'?gif:webp;
 return valid?ext:null;
}
async function parseBody(req:NextRequest){
 if(Number(req.headers.get('content-length')??0)>3_145_728)return {error:json({message:'Multipart request too large'},413)} as const;
 if(!(req.headers.get('content-type')??'').toLowerCase().startsWith('multipart/form-data'))return {error:json({message:'Expected multipart form-data'},415)} as const;
 try{
  const form=await req.formData();for(const key of form.keys())if(!['name','category','status','file'].includes(key)||form.getAll(key).length>1)return {error:json({message:'Invalid form fields'},400)} as const;
  const name=form.get('name'),category=form.get('category'),status=form.get('status'),file=form.get('file');
  if(typeof name!=='string'||!name.trim()||name.length>255||typeof category!=='string'||!/^[0-9]{1,14}$/.test(category)||!Number.isSafeInteger(Number(category))||typeof status!=='string'||!['0','1'].includes(status))return {error:json({message:'Invalid Sub Category fields'},400)} as const;
  let image:null|{bytes:Uint8Array;ext:string}=null;
  if(file!==null&&file!==''){
   if(!(file instanceof File)||!file.size||file.size>2_097_152)return {error:json({message:'Invalid image'},400)} as const;
   const bytes=new Uint8Array(await file.arrayBuffer()),ext=imageExt(file,bytes);
   if(!ext)return {error:json({message:'Invalid image signature'},400)} as const;
   image={bytes,ext};
  }
  return {data:{name:name.trim(),category:Number(category),status:Number(status),image}} as const;
 }catch{return {error:json({message:'Invalid multipart form'},400)} as const;}
}
async function conflict(c:PoolConnection,name:string,id:number){
 for(const table of ['categories','sub_categories','item_category','item_subcategory']){
  const extra=table==='sub_categories'?' AND sub_category_id<>?':'';
  const args=table==='sub_categories'?[name,id]:[name];
  const [rows]=await c.execute<RowDataPacket[]>(`SELECT name FROM ${table} WHERE is_delete=0 AND LOWER(TRIM(name))=LOWER(TRIM(?))${extra} LIMIT 1`,args);
  if(rows.length)return true;
 }
 return false;
}
export async function updateSubCategory(req:NextRequest,raw:string){
 const denied=subCategoriesQaGate(req);if(denied)return denied;
 const id=validId(raw);if(id===null)return json({message:'Sub Category not found'},404);
 const parsed=await parseBody(req);if('error' in parsed)return parsed.error;
 const value=parsed.data,root=storageRoot();if(!root)return json({message:'QA storage unavailable'},403);
 const imageUuid=randomUUID();
 let newFile:string|null=null,committed=false;
 try{
  if(value.image){const folder=join(root,'sub_category');await mkdir(folder,{recursive:true});newFile=join(folder,`${imageUuid}.${value.image.ext}`);await writeFile(newFile,value.image.bytes,{flag:'wx',mode:0o600});}
  const result=await qaTransaction(async c=>{
   const [current]=await c.execute<Sub[]>(select.replace('LIMIT 1','LIMIT 1 FOR UPDATE'),[id]);
   if(!current.length)return {kind:'missing'} as const;
   if(await conflict(c,value.name,id))return {kind:'conflict'} as const;
   let fileId=current[0].file_id;
   if(newFile){const relative='upload/sub_category/'+newFile.split(/[\\/]/).pop();
    // Never overwrite or unlink a legacy/live asset. A new isolated QA image row is used.
    const [insert]=await c.execute<ResultSetHeader>('INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (?,?,NOW(),NOW())',[imageUuid,relative]);fileId=insert.insertId;
   }
   await c.execute('UPDATE sub_categories SET name=?,slug=?,category=?,status=?,file_id=?,updated_at=NOW() WHERE sub_category_id=?',[value.name,slug(value.name),value.category,value.status,fileId,id]);
   const [rows]=await c.execute<Sub[]>(select,[id]);return {kind:'ok',row:rows[0]} as const;
  });
  if(result.kind==='missing')return json({message:'Sub Category not found'},404);
  if(result.kind==='conflict')return json({error:'Sub Category name already exists. Please check logs.'},400);
  committed=true;return json({message:'Sub Category updated',subCategories:result.row});
 }catch{return fail();}finally{
  if(newFile&&!committed)await unlink(newFile).catch(()=>{});
  // Legacy/live asset paths are never deleted during a QA update.
 }
}
// Only new uploads carry the same UUID in their metadata and filename.
// Preserve legacy paths, duplicate metadata and media still linked elsewhere.
async function stageUnusedImage(c:PoolConnection,fileId:number,staged:Map<string,string>){
 const raw=qaRoot();
 if(!raw||raw!==storageRoot()||process.env.NODE_ENV==='production')return;
 const dbName=process.env.DB_NAME??'';
 if(!/(^|[_-])(qa|test|sandbox)([_-]|$)/i.test(dbName)||!['localhost','127.0.0.1','::1'].includes(process.env.DB_HOST??''))return;
 const [images]=await c.execute<RowDataPacket[]>('SELECT uuid,file FROM upload_images WHERE upload_image_id=? FOR UPDATE',[fileId]);
 const image=images[0];
 const match=/^upload\/sub_category\/([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})\.(png|jpe?g|gif|webp)$/.exec(image?.file??'');
 if(!match||image.uuid!==match[1])return;
 const [aliases]=await c.execute<RowDataPacket[]>('SELECT 1 FROM upload_images WHERE file=? AND upload_image_id<>? LIMIT 1 FOR UPDATE',[image.file,fileId]);
 if(aliases.length)return;
 for(const [table,column] of productImageReferences){
  const [links]=await c.execute<RowDataPacket[]>(`SELECT 1 FROM ${table} WHERE ${column}=? LIMIT 1 FOR UPDATE`,[fileId]);
  if(links.length)return;
 }
 const [products]=await c.execute<RowDataPacket[]>('SELECT 1 FROM products WHERE file_id=? OR FIND_IN_SET(?,file_ids)>0 LIMIT 1 FOR UPDATE',[fileId,fileId]);
 if(products.length)return;
 const root=await realpath(raw);
 if(relative(root,raw)!=='')throw Error('Unsafe subcategory root');
 const folder=join(root,'sub_category');
 if(relative(folder,await realpath(folder))!=='')throw Error('Unsafe subcategory directory');
 const file=join(folder,match[1]+'.'+match[2]);
 if(!(await lstat(file)).isFile())throw Error('Unsafe subcategory file');
 const pending=file+'.pending-'+randomUUID();
 await rename(file,pending);
 staged.set(pending,file);
 await c.execute('DELETE FROM upload_images WHERE upload_image_id=?',[fileId]);
}

export async function deleteSubCategory(req:NextRequest,raw:string){
 const denied=subCategoriesQaGate(req);if(denied)return denied;
 const id=validId(raw);if(id===null)return json({message:'Sub Category not found'},404);
 const staged=new Map<string,string>();
 let response:Response;
 try{response=await qaTransaction(async c=>{
  const [rows]=await c.execute<Sub[]>(select.replace('LIMIT 1','LIMIT 1 FOR UPDATE'),[id]);if(!rows.length)return json({message:'Sub Category not found'},404);
  await c.execute('DELETE FROM sub_categories WHERE sub_category_id=?',[id]);
  if(rows[0].file_id)await stageUnusedImage(c,rows[0].file_id,staged);
  return json({message:'Sub Category deleted successfully'});
 });}catch{
  for(const [pending,file] of staged)await rename(pending,file);
  return fail();
 }
 for(const pending of staged.keys()){
  try{await unlink(pending);}catch{return json({message:'Subcategory deleted but staged image cleanup failed.'},500);}
 }
 return response;
}
async function boolBody(req:NextRequest,key:'status'|'is_delete'){
 if(Number(req.headers.get('content-length')??0)>4_096)return null;
 if(!(req.headers.get('content-type')??'').toLowerCase().includes('application/json'))return null;
 try{const obj:unknown=await req.json();if(!obj||typeof obj!=='object'||Array.isArray(obj))return null;
  const value=(obj as Record<string,unknown>)[key];return value===0||value===1?value:null;
 }catch{return null;}
}
export async function patchSubCategory(req:NextRequest,raw:string,key:'status'|'is_delete'){
 const denied=subCategoriesQaGate(req);if(denied)return denied;
 const id=validId(raw);if(id===null)return json({message:'Sub Category not found'},404);
 const value=await boolBody(req,key);
 if(value===null)return json({message:key==='status'?'Invalid status. Use 1 (Active) or 0 (Deactive).':'Invalid delete status. Use 1 (Active) or 0 (Deactive).'},400);
 try{return await qaTransaction(async c=>{
  const [existing]=await c.execute<Sub[]>(select.replace('LIMIT 1','LIMIT 1 FOR UPDATE'),[id]);
  if(!existing.length)return json({message:key==='status'?'Sub Category not found':'Sub Categories not found'},404);
  let name=existing[0].name;
  // Sequelize's beforeUpdate hook appends -deleted-{id} on transition to is_delete=1.
  if(key==='is_delete'&&value===1&&existing[0].is_delete!==1&&!name.includes('-deleted-'))name+=`-deleted-${id}`;
  if(key==='is_delete')await c.execute('UPDATE sub_categories SET is_delete=?,name=?,slug=?,updated_at=NOW() WHERE sub_category_id=?',[value,name,slug(name),id]);
  else await c.execute('UPDATE sub_categories SET status=?,updated_at=NOW() WHERE sub_category_id=?',[value,id]);
  const [rows]=await c.execute<Sub[]>(select,[id]);return json({message:key==='status'?'Status updated':'Sub Categories is removed',subCategories:rows[0]});
 });}catch{return fail();}
}

/** POST /categories is a read-only original controller: no QA write gate. */
export async function subCategoriesByCategories(req:NextRequest){
 if(Number(req.headers.get('content-length')??0)>16_384)return json({error:'Request too large'},413);
 if(!(req.headers.get('content-type')??'').toLowerCase().includes('application/json'))return json({error:'categories array is required'},400);
 let input:unknown;try{input=await req.json();}catch{return json({error:'categories array is required'},400);}
 const cats=input&&typeof input==='object'&&!Array.isArray(input)?(input as Record<string,unknown>).categories:null;
 if(!Array.isArray(cats))return json({error:'categories array is required'},400);
 if(cats.length>150)return json({error:'Too many categories'},400);
 const parsed=cats.map(x=>typeof x==='number'||typeof x==='string'?String(x):'');
 if(parsed.some(x=>!/^[0-9]{1,14}$/.test(x)||!Number.isSafeInteger(Number(x))))return json({error:'Invalid categories'},400);
 const ids=[...new Set(parsed.map(Number))];if(!ids.length)return json([]);
 const marks=ids.map(()=>'?').join(',');const db=localAccountDatabase();if(!db)return fail();
 try{
  const [rows]=await db.execute<(Sub&{category_name:string|null})[]>(`SELECT s.sub_category_id AS id,s.uuid,s.name,s.slug,s.category,s.file_id,s.status,s.is_delete,s.created_at,s.updated_at,c.name AS category_name FROM sub_categories s LEFT JOIN categories c ON c.category_id=s.category WHERE s.category IN (${marks}) AND s.is_delete=0 AND s.status=1 ORDER BY s.sub_category_id ASC`,ids);
  const [products]=await db.execute<(RowDataPacket&{id:number;cnt:number})[]>(`SELECT p.sub_category AS id,COUNT(p.product_id) AS cnt FROM products p INNER JOIN users u ON u.user_id=p.user_id AND u.status=1 AND u.is_approve=1 AND u.is_delete=0 WHERE p.category IN (${marks}) AND p.is_delete=0 AND p.is_approve=1 AND p.status=1 GROUP BY p.sub_category`,ids);
  const [companies]=await db.execute<(RowDataPacket&{id:number;cnt:number})[]>(`SELECT sc.subcategory_id AS id,COUNT(DISTINCT u.company_id) AS cnt FROM seller_categories sc INNER JOIN users u ON u.user_id=sc.user_id AND u.is_delete=0 AND u.status=1 AND u.is_approve=1 AND u.is_seller=1 INNER JOIN company_info ci ON ci.company_id=u.company_id AND ci.is_delete=0 WHERE sc.subcategory_id IS NOT NULL AND sc.category_id IN (${marks}) GROUP BY sc.subcategory_id`,ids);
  const pc=new Map(products.map(x=>[Number(x.id),Number(x.cnt)])),cc=new Map(companies.map(x=>[Number(x.id),Number(x.cnt)]));
  return json(rows.map(r=>{const {category_name,...rest}=r;return {...rest,Categories:{id:r.category,name:category_name},getStatus:Number(r.status)===1?'Active':'Inactive',category_name:category_name??null,product_count:pc.get(Number(r.id))??0,company_count:cc.get(Number(r.id))??0};}));
 }catch{return fail();}
}
