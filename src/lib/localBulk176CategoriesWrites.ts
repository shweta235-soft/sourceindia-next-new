import {isolatedUploadsEnabled} from '@/lib/isolatedUploadGate';
import {MediaChanges,multipart,Rejected} from '@/lib/isolatedUploadTransaction';
/** BULK176 Categories writes: only isolated QA DB, authenticated admin, same-origin. */
import {productionWritesEnabled, productionAdminWriteGate} from '@/lib/sourceindiaProductionWrites';
import type { NextRequest } from 'next/server';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { randomUUID } from 'node:crypto';
import { localAccountDatabase } from '@/lib/localAccountDatabase';
import { adminSessionCookie, readAdminSession } from '@/lib/adminSession';
import { categoryDetail } from '@/lib/localBulk174Categories';
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const invalid=(message='Invalid request.')=>json({message},400);
const id=(s:unknown):number|null=>typeof s==='string'&&/^[1-9]\d{0,14}$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):null;
const taxonomy=[
 ['categories','category_id','Category'],
 ['sub_categories','sub_category_id','Sub Category'],
 ['item_category','item_category_id','Item Category'],
 ['item_subcategory','item_subcategory_id','Item Sub Category'],
] as const;
function categorySlug(name:string){
 return name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}
const qa=(req:NextRequest):Response|null=>{
 if(productionWritesEnabled())return productionAdminWriteGate(req);
 const e=process.env, name=e.DB_NAME??'', host=(e.DB_HOST??'').toLowerCase();
 if(e.NODE_ENV==='production'||e.BULK176_CATEGORY_WRITES_ENABLED!=='1'||e.BULK176_QA_DB_ACK!==name||!/(qa|test|sandbox)/i.test(name)||!['localhost','127.0.0.1','::1'].includes(host))return json({message:'Category writes disabled outside isolated QA.'},403);
 const session=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
 if(!session)return json({message:'Admin session required.'},401);
 const origin=req.headers.get('origin');if(!origin||origin!==new URL(req.url).origin)return json({message:'Same-origin request required.'},403);
 return null;
};
async function body(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!(req.headers.get('content-type')??'').toLowerCase().includes('application/json'))return null;
 try{const v:unknown=await req.json();return v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;}catch{return null;}
}
export async function categoryBulkDelete(req:NextRequest){
 const denied=qa(req);if(denied)return denied;
 const data=await body(req);if(!data||Object.keys(data).some(k=>k!=='ids')||!Array.isArray(data.ids)||data.ids.length<1||data.ids.length>100)return invalid('Please provide an array of IDs to update.');
 const ids=data.ids.map(v=>id(typeof v==='number'?String(v):v));if(ids.some(v=>v===null)||new Set(ids).size!==ids.length)return invalid('Invalid category IDs.');
 const db=localAccountDatabase();if(!db)return json({message:'Local database unavailable.'},503);
 const conn=await db.getConnection().catch(()=>null);if(!conn)return json({message:'Local database unavailable.'},503);
 let active=false;
 try{await conn.beginTransaction();active=true;
  const marks=ids.map(()=>'?').join(',');
  const [rows]=await conn.query<RowDataPacket[]>(`SELECT category_id FROM categories WHERE category_id IN (${marks}) AND is_delete=0 FOR UPDATE`,ids);
  if(!rows.length){await conn.rollback();active=false;return json({message:'No categories found with the given IDs.'},404);}
  await conn.query<ResultSetHeader>(`UPDATE categories SET is_delete=1,updated_at=NOW() WHERE category_id IN (${marks}) AND is_delete=0`,ids);
  await conn.commit();active=false;return json({message:`${rows.length} categories marked as deleted.`});
 }catch{return json({message:'Category bulk delete failed.'},500);}finally{if(active)try{await conn.rollback();}catch{}conn.release();}
}
export async function categoryUpdate(req:NextRequest,raw:string){
 const denied=qa(req);if(denied)return denied;
 const parsed=id(raw);if(!parsed)return invalid();
 let data:Record<string,unknown>|null=null;
 let image:{ext:string;bytes:Buffer}|undefined;
 if((req.headers.get('content-type')??'').toLowerCase().includes('multipart/form-data')){
  try{
   const form=await multipart(req,['name','top_category','status'],'file',1,4*1024*1024);
   data=form.fields;image=form.images[0];
  }catch(error){return error instanceof Rejected?json({message:error.message},error.status):invalid('Invalid category update form.');}
 }else data=await body(req);
 if(!data)return json({message:'Send category fields as JSON or include a valid image in multipart form data.'},415);
 const allowed=['name','top_category','status'];if(!Object.keys(data).length||Object.keys(data).some(k=>!allowed.includes(k)))return invalid('Unsupported category fields.');
 if(data.name!==undefined&&(typeof data.name!=='string'||!data.name.trim()||data.name.length>190))return invalid('Invalid category name.');
 for(const k of ['top_category','status'])if(data[k]!==undefined){
  if(data[k]==='0'||data[k]==='1')data[k]=Number(data[k]);
  if(data[k]!==0&&data[k]!==1)return invalid('Invalid category status.');
 }
 if(data.name!==undefined&&!image&&isolatedUploadsEnabled())return (await import('@/lib/isolatedCatalogueWrites')).renameCategory(req,parsed,data);
 const db=localAccountDatabase();if(!db)return json({message:'Local database unavailable.'},503);
 const conn=await db.getConnection().catch(()=>null);if(!conn)return json({message:'Local database unavailable.'},503);
 let active=false,committed=false;
 const media=image?new MediaChanges():undefined;
 try{await conn.beginTransaction();active=true;
  const [existing]=await conn.execute<RowDataPacket[]>('SELECT category_id,name,slug,status,top_category FROM categories WHERE category_id=? AND is_delete=0 FOR UPDATE',[parsed]);
  if(!existing.length){await conn.rollback();active=false;return json({message:'Category not found'},404);}
  if(data.name!==undefined&&String(data.name).trim().toLowerCase()!==String(existing[0].name).trim().toLowerCase()){
   // Match the original cross-taxonomy conflict audit while keeping the update QA-gated.
   const name=String(data.name).trim();
   for(const [table,key,label] of taxonomy){
    const ownCategory=table==='categories';
    const [matches]=await conn.execute<RowDataPacket[]>(
     `SELECT ${key} FROM ${table} WHERE is_delete=0 AND LOWER(TRIM(name))=LOWER(?)${ownCategory?' AND category_id<>?':''} LIMIT 1 FOR UPDATE`,
     ownCategory?[name,parsed]:[name]
    );
    if(matches.length){
     await conn.execute<ResultSetHeader>(`INSERT INTO category_conflict_logs
      (uuid,source_module,conflict_module,conflict_flow,conflict_name,created_at,updated_at)
      VALUES (?,?,?,?,?,NOW(),NOW())`,[randomUUID(),'Category',label,taxonomy.map((entry)=>entry[2]).join(' | '),name]);
     await conn.commit();active=false;
     return json({message:'Category name already exists. Conflict was recorded.'},400);
    }
   }
   const nextSlug=categorySlug(name);
   if(!nextSlug||nextSlug.length>255)return invalid('A valid category slug is required.');
   const [slugMatches]=await conn.execute<RowDataPacket[]>('SELECT category_id FROM categories WHERE slug=? AND category_id<>? LIMIT 1 FOR UPDATE',[nextSlug,parsed]);
   if(slugMatches.length)return json({message:'Category slug is already in use.'},409);
   data.name=name;
   data.slug=nextSlug;
  }
  const cols:string[]=[],args:unknown[]=[];
  for(const k of allowed)if(data[k]!==undefined){cols.push(`${k}=?`);args.push(k==='name'?String(data[k]).trim():data[k]);}
  if(data.slug!==undefined){cols.push('slug=?');args.push(data.slug);}
  if(image&&media){const saved=await media.save(conn,'category',image);cols.push('cat_file_id=?');args.push(saved.id);}
  await conn.execute<ResultSetHeader>(`UPDATE categories SET ${cols.join(',')},updated_at=NOW() WHERE category_id=?`,[...args,parsed]);
  await conn.commit();active=false;committed=true;
  if(media)await media.finish(true);
  const response=await categoryDetail(String(parsed));if(!response.ok)return response;
  const record=await response.json();return json({message:'Category updated successfully',category:record});
 }catch{
  if(active)try{await conn.rollback();}catch{}
  if(media&&!committed)try{await media.finish(false);}catch{return json({message:'Category update rolled back, but uploaded file cleanup needs inspection.'},503);}
  return json({message:'Category update failed.'},500);
 }finally{if(active)try{await conn.rollback();}catch{}conn.release();}
}
export async function categoryDelete(req:NextRequest,raw:string){
 const denied=qa(req);if(denied)return denied;
 const parsed=id(raw);if(!parsed)return invalid();
 if(isolatedUploadsEnabled())return (await import('@/lib/isolatedCatalogueWrites')).deleteCategory(req,parsed);
 const db=localAccountDatabase();if(!db)return json({message:'Local database unavailable.'},503);
 const conn=await db.getConnection().catch(()=>null);if(!conn)return json({message:'Local database unavailable.'},503);
 let active=false;
 try{await conn.beginTransaction();active=true;
  const [rows]=await conn.execute<RowDataPacket[]>('SELECT category_id,cat_file_id FROM categories WHERE category_id=? FOR UPDATE',[parsed]);
  if(!rows.length){await conn.rollback();active=false;return json({message:'Category not found'},404);}
  // Original controller also destroys image record and filesystem file; never leave orphans.
  if(rows[0].cat_file_id!==null&&Number(rows[0].cat_file_id)>0){await conn.rollback();active=false;return json({message:'Category image requires verified transactional filesystem deletion.'},501);}
  // Reject all referenced category rows rather than cascade or mutate related modules.
  const dependencies:[string,string][]=[['sub_categories','category'],['item_category','category_id'],['item_subcategory','category_id'],['products','category'],['seller_categories','category_id']];
  for(const [table,column] of dependencies){const [related]=await conn.query<RowDataPacket[]>(`SELECT 1 FROM ${table} WHERE ${column}=? LIMIT 1`,[parsed]);if(related.length){await conn.rollback();active=false;return json({message:'Category has linked records; hard deletion refused.'},409);}}
  await conn.execute<ResultSetHeader>('DELETE FROM categories WHERE category_id=?',[parsed]);await conn.commit();active=false;
  return json({message:'Category deleted successfully'});
 }catch{return json({message:'Category delete failed or cannot verify dependencies.'},409);}finally{if(active)try{await conn.rollback();}catch{}conn.release();}
}
