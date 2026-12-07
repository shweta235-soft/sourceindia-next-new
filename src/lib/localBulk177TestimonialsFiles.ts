/** BULK177: Express testimonials writes and upload_images read endpoints. */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import 'server-only';
import type {NextRequest} from 'next/server';
import type {RowDataPacket,ResultSetHeader,PoolConnection} from 'mysql2/promise';
import {randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,rename,unlink,stat} from 'node:fs/promises';
import {resolve,join,basename,sep,isAbsolute} from 'node:path';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';

const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const invalid=(message='Invalid request.')=>json({message},400);
const numberId=(raw:unknown)=>typeof raw==='string'&&/^[1-9]\d{0,14}$/.test(raw)&&Number.isSafeInteger(Number(raw))?Number(raw):null;
function db(){return localAccountDatabase();}
function gate(req:NextRequest):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 const e=process.env, host=(e.DB_HOST??'').trim().toLowerCase(), name=e.DB_NAME??'';
 if(e.NODE_ENV==='production'||e.BULK177_WRITES_ENABLED!=='1'||e.BULK177_QA_DB_ACK!==name||!/(qa|test|sandbox)/i.test(name)||!['localhost','127.0.0.1','::1'].includes(host))return json({message:'Testimonials writes disabled outside isolated QA database.'},403);
 if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return json({message:'Admin session required.'},401);
 const origin=req.headers.get('origin');if(!origin||origin!==new URL(req.url).origin)return json({message:'Same-origin request required.'},403);
 return null;
}
function root():string|null{
 const raw=process.env.BULK177_QA_UPLOAD_ROOT?.trim();if(!raw||!isAbsolute(raw))return null;
 const path=resolve(raw), cwd=resolve(process.cwd());
 if(!path.split(/[\\/]/).filter(Boolean).some(x=>/^(qa|test|sandbox)(?:[-_].*)?$/i.test(x)))return null;
 if(path===cwd||path.startsWith(cwd+sep)||path===resolve('/')||path.length<12)return null;
 return path;
}
const fsPath=(r:string,n:string)=>join(r,'testimonials',n);
function safeOriginal(p:unknown):string|null{
 if(typeof p!=='string')return null;
 const m=/^upload\/testimonials\/([0-9a-zA-Z][0-9a-zA-Z._-]{0,150})$/.exec(p);
 if(!m||m[1]==='.'||m[1]==='..'||basename(m[1])!==m[1])return null;
 return m[1];
}
function uploadedName(f:File,bytes:Uint8Array):string|null{
 const signatures=[
  {type:'image/png',ext:'.png',ok:bytes.length>=8&&[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x)},
  {type:'image/jpeg',ext:'.jpg',ok:bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255},
  {type:'image/webp',ext:'.webp',ok:bytes.length>=12&&String.fromCharCode(...bytes.subarray(0,4))==='RIFF'&&String.fromCharCode(...bytes.subarray(8,12))==='WEBP'},
 ];
 const s=signatures.find(x=>x.ok&&x.type===f.type);
 return s?randomUUID()+s.ext:null;
}
type Form={name:string;description:string;status:0|1;filename:string|null;bytes:Uint8Array|null};
async function form(req:NextRequest, requireFile:boolean):Promise<Form|null>{
 const ct=(req.headers.get('content-type')??'').toLowerCase();
 if(!ct.startsWith('multipart/form-data'))return null;
 const len=req.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>4*1024*1024))return null;
 let data:FormData;try{data=await req.formData();}catch{return null;}
 const keys=[...data.keys()];if(keys.some(k=>!['name','description','status','file','imageName'].includes(k)))return null;
 const name=data.get('name'),description=data.get('description'),status=data.get('status'),file=data.get('file');
 if(typeof name!=='string'||!name.trim()||name.length>255||typeof description!=='string'||!description.trim()||description.length>30000)return null;
 if(status!=='0'&&status!=='1')return null;
 if(requireFile&&!(file instanceof File))return null;
 if(file!==null&&!(file instanceof File))return null;
 let filename:string|null=null,bytes:Uint8Array|null=null;
 if(file instanceof File){if(file.size<12||file.size>3*1024*1024)return null;bytes=new Uint8Array(await file.arrayBuffer());filename=uploadedName(file,bytes);if(!filename)return null;}
 return {name:name.trim(),description:description.trim(),status:Number(status) as 0|1,filename,bytes};
}
async function record(conn:PoolConnection,id:number,lock=false){
 const [rows]=await conn.execute<RowDataPacket[]>(`SELECT t.testimonial_id AS id,t.uuid,t.name,t.description,t.status,t.file_id,t.is_delete,t.created_at,t.updated_at,u.file AS image_path FROM testimonials t LEFT JOIN upload_images u ON u.upload_image_id=t.file_id WHERE t.testimonial_id=? LIMIT 1${lock?' FOR UPDATE':''}`,[id]);
 return rows[0]??null;
}
const view=(r:RowDataPacket)=>({id:r.id,uuid:r.uuid,name:r.name,description:r.description,status:r.status,file_id:r.file_id,is_delete:r.is_delete,created_at:r.created_at,updated_at:r.updated_at});
async function quietDelete(path:string|null){if(path)try{await unlink(path);}catch{}}

export async function testimonialCreate(req:NextRequest){
 const denied=gate(req);if(denied)return denied;
 const storage=root();if(!storage)return json({message:'QA upload storage is not configured.'},503);
 const data=await form(req,true);if(!data||!data.filename||!data.bytes)return invalid('Valid multipart name, description, status and file are required.');
 const pool=db();if(!pool)return json({message:'Local database not configured.'},503);
 const filePath=fsPath(storage,data.filename);let created=false,conn:PoolConnection|null=null,tx=false;
 try{
  await mkdir(join(storage,'testimonials'),{recursive:true});await writeFile(filePath,data.bytes,{flag:'wx'});created=true;
  conn=await pool.getConnection();await conn.beginTransaction();tx=true;
  const [image]=await conn.execute<ResultSetHeader>('INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (?,?,NOW(),NOW())',[randomUUID(),`upload/testimonials/${data.filename}`]);
  const [insert]=await conn.execute<ResultSetHeader>('INSERT INTO testimonials (uuid,name,description,status,file_id,is_delete,created_at,updated_at) VALUES (?,?,?,?,?,0,NOW(),NOW())',[randomUUID(),data.name,data.description,data.status,image.insertId]);
  const row=await record(conn,insert.insertId);await conn.commit();tx=false;
  return json({message:'Testimonials created',testimonials:row?view(row):{id:insert.insertId,name:data.name,description:data.description,status:data.status,file_id:image.insertId}},201);
 }catch{return json({error:'Testimonials create failed.'},500);}finally{if(tx&&conn)try{await conn.rollback();}catch{}if(conn)conn.release();if(tx||!created){if(created)await quietDelete(filePath);}}
}

export async function testimonialUpdate(req:NextRequest,raw:string){
 const denied=gate(req);if(denied)return denied;const id=numberId(raw);if(!id)return invalid('Invalid testimonial id.');
 const data=await form(req,false);if(!data)return invalid('Valid multipart name, description and status required.');
 const storage=root();if(!storage)return json({message:'QA upload storage is not configured.'},503);
 const pool=db();if(!pool)return json({message:'Local database not configured.'},503);
 let conn:PoolConnection|null=null,tx=false,added:string|null=null,staged:string|null=null,original:string|null=null,committed=false;
 try{
  conn=await pool.getConnection();await conn.beginTransaction();tx=true;
  const existing=await record(conn,id,true);if(!existing){await conn.rollback();tx=false;return json({message:'Testimonials not found'},404);}
  let fileId=Number(existing.file_id);
  if(data.filename&&data.bytes){
   await mkdir(join(storage,'testimonials'),{recursive:true});
   if(existing.image_path){
    const old=safeOriginal(existing.image_path);if(!old)return json({message:'Existing file path cannot be safely replaced.'},409);
    original=fsPath(storage,old);staged=original+'.bulk177-'+randomUUID()+'.pending';
    try{await rename(original,staged);}catch{return json({message:'Existing QA image not available for replacement.'},409);}
   }
   added=fsPath(storage,data.filename);await writeFile(added,data.bytes,{flag:'wx'});
   if(fileId){await conn.execute('UPDATE upload_images SET file=?,updated_at=NOW() WHERE upload_image_id=?',[`upload/testimonials/${data.filename}`,fileId]);}
   else{const [image]=await conn.execute<ResultSetHeader>('INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (?,?,NOW(),NOW())',[randomUUID(),`upload/testimonials/${data.filename}`]);fileId=image.insertId;}
  }
  await conn.execute('UPDATE testimonials SET name=?,description=?,status=?,file_id=?,updated_at=NOW() WHERE testimonial_id=?',[data.name,data.description,data.status,fileId,id]);
  const updated=await record(conn,id);await conn.commit();tx=false;committed=true;
  if(staged)await quietDelete(staged);
  return json({message:'Testimonials updated',testimonials:updated?view(updated):null});
 }catch{return json({error:'Testimonials update failed.'},500);}finally{
  if(tx&&conn)try{await conn.rollback();}catch{}if(conn)conn.release();
  if(!committed){if(added)await quietDelete(added);if(staged&&original)try{await rename(staged,original);}catch{}}
 }
}

export async function testimonialDelete(req:NextRequest,raw:string){
 const denied=gate(req);if(denied)return denied;const id=numberId(raw);if(!id)return invalid('Invalid testimonial id.');
 const storage=root();if(!storage)return json({message:'QA upload storage is not configured.'},503);
 const pool=db();if(!pool)return json({message:'Local database not configured.'},503);
 let conn:PoolConnection|null=null,tx=false,staged:string|null=null,original:string|null=null,committed=false;
 try{
  conn=await pool.getConnection();await conn.beginTransaction();tx=true;
  const existing=await record(conn,id,true);if(!existing){await conn.rollback();tx=false;return json({message:'Testimonials not found'},404);}
  if(existing.image_path){
   const old=safeOriginal(existing.image_path);if(!old)return json({message:'Image path cannot be safely deleted.'},409);
   original=fsPath(storage,old);staged=original+'.bulk177-'+randomUUID()+'.pending';
   try{await rename(original,staged);}catch{return json({message:'Image is not located in isolated QA storage.'},409);}
  }
  await conn.execute('DELETE FROM testimonials WHERE testimonial_id=?',[id]);
  if(existing.file_id){const [related]=await conn.execute<RowDataPacket[]>('SELECT testimonial_id FROM testimonials WHERE file_id=? LIMIT 1',[existing.file_id]);if(!related.length)await conn.execute('DELETE FROM upload_images WHERE upload_image_id=?',[existing.file_id]);}
  await conn.commit();tx=false;committed=true;
  if(staged)await quietDelete(staged);
  return json({message:'Testimonials deleted successfully'});
 }catch{return json({error:'Testimonials delete failed.'},500);}finally{
  if(tx&&conn)try{await conn.rollback();}catch{}if(conn)conn.release();
  if(!committed&&staged&&original)try{await rename(staged,original);}catch{}
 }
}
export async function testimonialStatus(req:NextRequest,raw:string){
 const denied=gate(req);if(denied)return denied;const id=numberId(raw);if(!id)return invalid('Invalid testimonial id.');
 let body:unknown;try{body=await req.json();}catch{return invalid();}
 const input=body&&typeof body==='object'&&!Array.isArray(body)?body as Record<string,unknown>:null;
 if(!input||(input.status!==0&&input.status!==1))return invalid('Invalid status. Use 1 (Active) or 0 (Deactive).');
 const pool=db();if(!pool)return json({message:'Local database not configured.'},503);
 try{
  const [updated]=await pool.execute<ResultSetHeader>('UPDATE testimonials SET status=?,updated_at=NOW() WHERE testimonial_id=?',[input.status,id]);
  if(!updated.affectedRows)return json({message:'Testimonials not found'},404);
  const [rows]=await pool.execute<RowDataPacket[]>('SELECT testimonial_id AS id,uuid,name,description,status,file_id,is_delete,created_at,updated_at FROM testimonials WHERE testimonial_id=?',[id]);
  return json({message:'Status updated',testimonials:rows[0]??null});
 }catch{return json({error:'Status update failed.'},500);}
}
const fileCols='upload_image_id AS id,uuid,file,created_at,updated_at';
export async function filesList(){
 const pool=db();if(!pool)return json({message:'Local database not configured.'},503);
 try{const [rows]=await pool.execute<RowDataPacket[]>(`SELECT ${fileCols} FROM upload_images ORDER BY upload_image_id ASC`);return json(rows);}catch{return json({error:'File retrieval failed.'},500);}
}
export async function filesDetail(raw:string){
 const id=numberId(raw);if(!id)return invalid('Invalid file id.');
 const pool=db();if(!pool)return json({message:'Local database not configured.'},503);
 try{const [rows]=await pool.execute<RowDataPacket[]>(`SELECT ${fileCols} FROM upload_images WHERE upload_image_id=? LIMIT 1`,[id]);return rows[0]?json(rows[0]):json({message:'File not found'},404);}catch{return json({error:'File retrieval failed.'},500);}
}
export async function testimonialQaAsset(raw:string){
 if(!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(raw))return new Response('Not found',{status:404});
 const storage=root();if(!storage)return new Response('Not found',{status:404});
 const path=fsPath(storage,raw);
 try{const info=await stat(path);if(!info.isFile()||info.size>3*1024*1024)return new Response('Not found',{status:404});
 const bytes=await readFile(path);const ext=raw.split('.').at(-1);return new Response(Buffer.from(bytes),{headers:{'Content-Type':ext==='png'?'image/png':ext==='webp'?'image/webp':'image/jpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }catch{return new Response('Not found',{status:404});}
}
