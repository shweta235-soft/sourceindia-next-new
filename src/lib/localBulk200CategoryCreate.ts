import {isolatedUploadsEnabled} from '@/lib/isolatedUploadGate';
/** BULK200: Category creation (multipart upload + DB rows) restricted to isolated QA.
 * Never writes to live/production database or modifies original React source.
 */
import type {NextRequest} from 'next/server';
import type {RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile,unlink,lstat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {bulk200Json as reply,bulk200QaGate,bulk200VerifyDb} from '@/lib/localBulk200Safety';

const MAX_IMAGE=4*1024*1024;
const types:Record<string,string>={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
const validSignature=(b:Buffer,type:string)=>type==='image/png'?b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):
 type==='image/jpeg'?b.length>=3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff:
 type==='image/webp'?b.length>=12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP':false;
const slugify=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const isFlag=(s:FormDataEntryValue|null)=>s==='0'||s==='1';

export async function bulk200CategoryCreate(req:NextRequest):Promise<Response>{
 const denied=bulk200QaGate(req,'BULK200_CATEGORY_CREATE_ENABLED');if(denied)return denied;
 const type=req.headers.get('content-type')??'';
 if(!/^multipart\/form-data\s*;/i.test(type))return reply({message:'Multipart category image required.'},415);
 const length=req.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_IMAGE+32768))return reply({message:'Image upload too large.'},413);
 let data:FormData;
 try{data=await req.formData();}catch{return reply({message:'Invalid multipart request.'},400);}
 const keys=[...data.keys()];
 if(keys.some(k=>!['file','name','top_category','status'].includes(k)||data.getAll(k).length!==1))return reply({message:'Invalid category fields.'},400);
 const name=data.get('name'),top=data.get('top_category'),status=data.get('status'),part=data.get('file');
 if(typeof name!=='string'||!name.trim()||name.length>190||!isFlag(top)||!isFlag(status)||
  !part||typeof part==='string'||!types[part.type]||part.size<8||part.size>MAX_IMAGE)
  return reply({message:'Valid name, top_category, status and image required.'},400);
 const clean=name.trim();const bytes=Buffer.from(await part.arrayBuffer());
 if(bytes.length!==part.size||!validSignature(bytes,part.type))return reply({message:'Invalid image signature.'},400);
 const pool=localAccountDatabase();if(!pool)return reply({message:'Local QA DB not configured.'},503);
 const conn=await pool.getConnection().catch(()=>null);if(!conn)return reply({message:'QA DB unavailable.'},503);
 let active=false,filePath:string|null=null,fileCreated=false,committed=false;
 try{
  await bulk200VerifyDb(conn);
  const [admins]=await conn.execute<RowDataPacket[]>(`SELECT admin_id FROM admins WHERE admin_id=? AND status=1 LIMIT 1`,[
   // Read admin identity only after bulk200QaGate validated the session; explicit recheck done below.
   Number(readAdminSession(req.cookies.get(adminSessionCookie)?.value)?.id??0)
  ]);
  // The strict check is intentional: do not create categories if admin identity cannot be proven.
  if(!admins.length)return reply({message:'Active QA admin record required.'},403);
  await conn.beginTransaction();active=true;
  const conflictTables:[string,string,string][]=[
   ['categories','Category','category_id'],['sub_categories','Sub Category','sub_category_id'],
   ['item_category','Item Category','item_category_id'],['item_subcategory','Item Sub Category','item_subcategory_id']
  ];
  let conflict:string|null=null;
  for(const [table,module] of conflictTables){
   const [matches]=await conn.execute<RowDataPacket[]>(`SELECT name FROM ${table} WHERE is_delete=0 AND LOWER(TRIM(name))=? LIMIT 1 FOR UPDATE`,[clean.toLowerCase()]);
   if(matches.length){conflict=module;break;}
  }
  if(conflict){
   await conn.rollback();active=false;
   const flow=conflictTables.map(row=>row[1]).join(' | ');
   await conn.execute<ResultSetHeader>(`INSERT INTO category_conflict_logs
    (uuid,source_module,conflict_module,conflict_flow,conflict_name,created_at,updated_at)
    VALUES (?,'Category',?,?,?,NOW(),NOW())`,[randomUUID(),conflict,flow,clean]);
   return reply({error:'Category name already exists. Please check logs.'},400);
  }
  const fileId=randomUUID();const nameOnDisk=`${fileId}.${types[part.type]}`;
  const localPath=`upload/category/${nameOnDisk}`;
  const targetDir=resolve(process.cwd(),'public','upload','category');
  await mkdir(targetDir,{recursive:true});
  // Verify directory itself is not a symlink before writing.
  if((await lstat(targetDir)).isSymbolicLink())throw Error('UNSAFE_UPLOAD_DIRECTORY');
  filePath=join(targetDir,nameOnDisk);
  await writeFile(filePath,bytes,{flag:'wx',mode:0o600});fileCreated=true;
  const [upload]=await conn.execute<ResultSetHeader>(`INSERT INTO upload_images (uuid,file,created_at,updated_at)
   VALUES (?,?,NOW(),NOW())`,[isolatedUploadsEnabled()?fileId:randomUUID(),localPath]);
  const [created]=await conn.execute<ResultSetHeader>(`INSERT INTO categories
   (uuid,name,slug,cat_file_id,top_category,status,is_delete,created_at,updated_at)
   VALUES (?,?,?,?,?,?,0,NOW(),NOW())`,[randomUUID(),clean,slugify(clean),upload.insertId,Number(top),Number(status)]);
  const [rows]=await conn.execute<RowDataPacket[]>('SELECT * FROM categories WHERE category_id=? LIMIT 1',[created.insertId]);
  await conn.commit();active=false;committed=true;
  const record={...rows[0],id:created.insertId,CategoryImage:{file:localPath}};
  return reply({message:'Categories created',categories:record},201);
 }catch{
  return reply({message:'Category creation failed; no successful write claimed.'},503);
 }finally{
  if(active)try{await conn.rollback();}catch{}
  if(filePath&&fileCreated&&!committed)try{await unlink(filePath);}catch{}
  conn.release();
 }
}
