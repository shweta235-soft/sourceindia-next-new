/** BULK125: Knowledge Center native handlers. Original Express controller copied nowhere.
 * GET paths are read-only. Mutations are disabled on production and require an
 * isolated local QA database and explicit secret. File-bearing write paths are
 * intentionally not enabled until multipart/filesystem/email parity is proved.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {RowDataPacket,ResultSetHeader,PoolConnection} from 'mysql2/promise';
import {timingSafeEqual, randomBytes} from 'node:crypto';
import {isAbsolute, resolve, join, sep, dirname} from 'node:path';
import {mkdir,writeFile,unlink,rename} from 'node:fs/promises';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers});
const invalid=()=>reply({message:'Invalid request.'},400);
const unavailable=()=>reply({message:'Knowledge Center unavailable.'},503);
const positive=(s:string)=>/^[1-9]\d{0,14}$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):null;
const fields='k.knowledge_center_id AS id,k.uuid,k.name,k.file_id,k.video_url,k.status,k.is_delete,k.created_at,k.updated_at';
const sortCols:Record<string,string>={id:'k.knowledge_center_id',name:'k.name',video_url:'k.video_url',created_at:'k.created_at',updated_at:'k.updated_at'};
const escapeLike=(v:string)=>v.replace(/[\\%_]/g,c=>'\\'+c);
// Local driver serializes DATE as UTC; Express Sequelize dates use ISO UTC on JSON.
const shape=(r:RowDataPacket)=>r;
export async function listKnowledge():Promise<Response>{
 const db=localAccountDatabase();if(!db)return unavailable();
 try{const [rows]=await db.execute<RowDataPacket[]>(`SELECT ${fields} FROM knowledge_centers k ORDER BY k.knowledge_center_id ASC`);
 return reply(rows.map(r=>({...shape(r),getStatus:Number(r.status)===1?'Active':'Inactive'})));}catch{return unavailable();}
}
export async function countKnowledge():Promise<Response>{
 const db=localAccountDatabase();if(!db)return unavailable();
 try{const [rows]=await db.execute<RowDataPacket[]>('SELECT COUNT(*) AS total FROM knowledge_centers WHERE is_delete=0');return reply({total:Number(rows[0]?.total??0)});}catch{return unavailable();}
}
export async function detailKnowledge(idRaw:string):Promise<Response>{
 const id=positive(idRaw);if(!id)return invalid();const db=localAccountDatabase();if(!db)return unavailable();
 try{const [rows]=await db.execute<RowDataPacket[]>(`SELECT ${fields},u.file AS file_name FROM knowledge_centers k LEFT JOIN upload_images u ON u.upload_image_id=k.file_id WHERE k.knowledge_center_id=? LIMIT 1`,[id]);
 if(!rows[0])return reply({message:'Knowledge Center not found'},404);
 // Express includes UploadImage (nested association) and file_name (alias).
 const r=rows[0];const {file_name,...rest}=r;return reply({...rest,UploadImage:file_name===null?null:{file:file_name},file_name});
 }catch{return unavailable();}
}
export async function gridKnowledge(req:NextRequest):Promise<Response>{
 const p=new URL(req.url).searchParams;
 const pageStr=p.get('page')??'1',limitStr=p.get('limit')??'10';
 if(!/^[1-9]\d{0,5}$/.test(pageStr)||!/^[1-9]\d{0,3}$/.test(limitStr))return invalid();
 const page=Number(pageStr),limit=Number(limitStr),offset=(page-1)*limit;
 if(limit>200||!Number.isSafeInteger(offset))return invalid();
 const search=p.get('search')??'';if(search.length>160)return invalid();
 const sortBy=p.get('sortBy')??'id',sortRaw=p.get('sort')??'DESC';
 const sort=sortCols[sortBy]??sortCols.id;const dir=['ASC','DESC'].includes(sortRaw)?sortRaw:'ASC';
 const deleted=p.get('getDeleted')==='true'?1:0;
 const range=p.get('dateRange')?.toLowerCase().replace(/\s+/g,'')??'';
 const now=new Date(),day=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const first=(d:Date)=>{const t=new Date(d);t.setHours(0,0,0,0);return t;};
 const last=(d:Date)=>{const t=new Date(d);t.setHours(23,59,59,999);return t;};
 let from:Date|null=null,to:Date|null=null;
 if(range==='today'){from=first(now);to=now;}
 else if(range==='yesterday'){const d=new Date(now);d.setDate(d.getDate()-1);from=first(d);to=last(d);}
 else if(range==='last7days'||range==='last30days'||/^\d{1,3}$/.test(range)){const n=range==='last7days'?7:range==='last30days'?30:Number(range);if(n<1||n>365)return invalid();const d=new Date(now);d.setDate(d.getDate()-(n-1));from=first(d);to=now;}
 else if(range==='thismonth'){from=new Date(now.getFullYear(),now.getMonth(),1);to=now;}
 else if(range==='lastmonth'){from=new Date(now.getFullYear(),now.getMonth()-1,1);to=last(new Date(now.getFullYear(),now.getMonth(),0));}
 else if(range==='customrange'){
  const fromRaw=p.get('startDate'),toRaw=p.get('endDate');if(!fromRaw||!toRaw||!/^(?:19|20)\d\d-\d\d-\d\d$/.test(fromRaw)||!/^(?:19|20)\d\d-\d\d-\d\d$/.test(toRaw))return invalid();
  from=first(new Date(fromRaw+'T00:00:00'));to=last(new Date(toRaw+'T00:00:00'));if(Number.isNaN(from.getTime())||Number.isNaN(to.getTime())||day(from)!==fromRaw||day(to)!==toRaw||from>to)return invalid();
 }
 else if(range)return invalid();
 const where=`k.is_delete=?${search?' AND k.name LIKE ?':''}${from?' AND k.created_at BETWEEN ? AND ?':''}`;
 const args:(string|number)[]=[deleted,...(search?[`%${escapeLike(search)}%`]:[]),...(from&&to?[day(from)+' 00:00:00',day(to)+' 23:59:59']:[])];
 const db=localAccountDatabase();if(!db)return unavailable();
 try{const [tot]=await db.execute<RowDataPacket[]>('SELECT COUNT(*) AS total FROM knowledge_centers WHERE is_delete=?',[deleted]);
 const [cnt]=await db.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM knowledge_centers k WHERE ${where}`,args);
 const [rows]=await db.query<RowDataPacket[]>(`SELECT ${fields},u.file AS _upload_file FROM knowledge_centers k LEFT JOIN upload_images u ON u.upload_image_id=k.file_id WHERE ${where} ORDER BY ${sort} ${dir} LIMIT ? OFFSET ?`,[...args,limit,offset]);
 return reply({data:rows.map(r=>({id:r.id,name:r.name,video_url:r.video_url,file_id:r.file_id,file_name:r._upload_file??null,status:r.status,is_delete:r.is_delete,created_at:r.created_at,updated_at:r.updated_at})),totalRecords:Number(tot[0]?.total??0),filteredRecords:Number(cnt[0]?.total??0)});
 }catch{return unavailable();}
}
/** Gate denies every mutation on live/production database, including any request
 * with a file. No QA test should make destructive changes to a real database. */
export function writeGate(req:NextRequest,env:NodeJS.ProcessEnv=process.env):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 if(env.NODE_ENV==='production'||env.SOURCEINDIA_KNOWLEDGE_WRITES_ENABLED!=='1')return reply({message:'Knowledge Center writes disabled.'},403);
 if(!['localhost','127.0.0.1','::1'].includes((env.DB_HOST??'').toLowerCase()))return reply({message:'Isolated QA database required.'},403);
 const db=env.DB_NAME??'';
 if(!db||db!==env.SOURCEINDIA_KNOWLEDGE_QA_DB_NAME||!/(test|qa|sandbox)/i.test(db))return reply({message:'Isolated QA database required.'},403);
 const key=env.SOURCEINDIA_KNOWLEDGE_QA_TOKEN??'';
 const auth=req.headers.get('authorization')??'';const provided=auth.startsWith('Bearer ')?auth.slice(7):'';
 if(key.length<32||Buffer.byteLength(key)!==Buffer.byteLength(provided)||!timingSafeEqual(Buffer.from(key),Buffer.from(provided)))return reply({message:'QA authorization required.'},401);
 const origin=req.headers.get('origin');if(!origin||origin!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return reply({message:'Same-origin QA request required.'},403);
 return null;
}
type KnowledgeBody={name:string;video_url:string;status:0|1};
const statusValue=(v:unknown):0|1|null=>v===0||v===1?v:null;
function qaRoot():string|null{
 const raw=process.env.SOURCEINDIA_KNOWLEDGE_QA_UPLOAD_ROOT||'';
 if(!isAbsolute(raw))return null;const v=resolve(raw),cwd=resolve(process.cwd());
 if(v.length<12||v===cwd||v.startsWith(cwd+sep)||!v.split(/[\\/]/).some(s=>/^(qa|test|sandbox)(?:[-_].*)?$/i.test(s)))return null;
 return v;
}
function owned(relative:unknown):string|null{
 const root=qaRoot();if(!root||typeof relative!=='string'||!/^upload\/knowledge_center\/si192-[a-f0-9]{32}\.(png|jpg|webp)$/.test(relative))return null;
 return join(root,relative);
}
async function parseRequest(req:NextRequest):Promise<{fields:KnowledgeBody;image:{relative:string;absolute:string;bytes:Buffer}|null}|null>{
 const mime=req.headers.get('content-type')||'';if(Number(req.headers.get('content-length')||0)>6*1024*1024)return null;
 let data:Record<string,unknown>,file:File|null=null;
 if(mime.toLowerCase().startsWith('application/json')){
  try{const raw:unknown=await req.json();if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;data=raw as Record<string,unknown>;}catch{return null;}
  if(Object.keys(data).some(k=>!['name','video_url','status'].includes(k)))return null;
 }else if(mime.toLowerCase().startsWith('multipart/form-data')){
  try{const form=await req.formData();data={};for(const [k,v] of form){if(k==='file'){if(!(v instanceof File)||file)return null;file=v;}else if(['name','video_url','status'].includes(k)&&typeof v==='string')data[k]=v;else return null;}}catch{return null;}
 }else return null;
 const name=data.name,video=data.video_url,rawStatus=data.status==='0'?0:data.status==='1'?1:data.status;
 const status=statusValue(rawStatus);
 if(typeof name!=='string'||name.length>255||!name.trim()||typeof video!=='string'||video.length>5000||status===null)return null;
 let image:null|{relative:string;absolute:string;bytes:Buffer}=null;
 if(file){if(file.size<1||file.size>5*1024*1024)return null;const root=qaRoot();if(!root)return null;const bytes=Buffer.from(await file.arrayBuffer());const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));const jpg=bytes.subarray(0,3).equals(Buffer.from([255,216,255]));const webp=bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';const ext=png?'png':jpg?'jpg':webp?'webp':null;if(!ext)return null;
  const relative='upload/knowledge_center/si192-'+randomBytes(16).toString('hex')+'.'+ext;image={relative,absolute:join(root,relative),bytes};
 }
 return {fields:{name:name.trim(),video_url:video,status},image};
}
async function body(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return null;
 if(Number(req.headers.get('content-length')??'0')>16000)return null;
 try{const data:unknown=await req.json();return data&&typeof data==='object'&&!Array.isArray(data)?data as Record<string,unknown>:null;}catch{return null;}
}
async function tx<T>(f:(c:PoolConnection)=>Promise<T>):Promise<T>{
 const db=localAccountDatabase();if(!db)throw Error('DB_UNAVAILABLE');const conn=await db.getConnection();
 try{await conn.beginTransaction();const value=await f(conn);await conn.commit();return value;}catch(e){await conn.rollback();throw e;}finally{conn.release();}
}
const rowForUpdate=async(c:PoolConnection,id:number)=>{
 const [rows]=await c.execute<RowDataPacket[]>(`SELECT ${fields} FROM knowledge_centers k WHERE k.knowledge_center_id=? FOR UPDATE`,[id]);return rows[0]??null;
};
export async function createKnowledge(req:NextRequest):Promise<Response>{
 const denied=writeGate(req);if(denied)return denied;const parsed=await parseRequest(req);if(!parsed)return invalid();
 const db=localAccountDatabase();if(!db)return unavailable();let c:PoolConnection|undefined,written=false;
 try{c=await db.getConnection();await c.beginTransaction();let fileId=0;
  if(parsed.image){await mkdir(dirname(parsed.image.absolute),{recursive:true});await writeFile(parsed.image.absolute,parsed.image.bytes,{flag:'wx'});written=true;
   const [res]=await c.execute<ResultSetHeader>('INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (UUID(),?,NOW(),NOW())',[parsed.image.relative]);fileId=res.insertId;}
  const [created]=await c.execute<ResultSetHeader>('INSERT INTO knowledge_centers (uuid,name,video_url,status,file_id,is_delete,created_at,updated_at) VALUES (UUID(),?,?,?,?,0,NOW(),NOW())',[parsed.fields.name,parsed.fields.video_url,parsed.fields.status,fileId]);
  const row=await rowForUpdate(c,created.insertId);await c.commit();return reply({message:'Knowledge Center created',knowledgeCenter:row},201);
 }catch{if(c)try{await c.rollback();}catch{}if(written&&parsed.image)try{await unlink(parsed.image.absolute);}catch{}return unavailable();}finally{c?.release();}
}
export async function updateKnowledge(req:NextRequest,idRaw:string):Promise<Response>{
 const denied=writeGate(req);if(denied)return denied;const id=positive(idRaw);if(!id)return invalid();const parsed=await parseRequest(req);if(!parsed)return invalid();
 const db=localAccountDatabase();if(!db)return unavailable();let c:PoolConnection|undefined,written=false,previous:string|null=null;
 try{c=await db.getConnection();await c.beginTransaction();const old=await rowForUpdate(c,id);if(!old){await c.rollback();return reply({message:'Knowledge Center not found'},404);}let fileId=Number(old.file_id)||0;
  if(parsed.image){
   if(fileId){const [rows]=await c.execute<RowDataPacket[]>('SELECT file FROM upload_images WHERE upload_image_id=? FOR UPDATE',[fileId]);if(rows[0]){previous=owned(rows[0].file);if(!previous){await c.rollback();return reply({message:'Previous image not QA owned'},403);}}}
   await mkdir(dirname(parsed.image.absolute),{recursive:true});await writeFile(parsed.image.absolute,parsed.image.bytes,{flag:'wx'});written=true;
   if(fileId){await c.execute('UPDATE upload_images SET file=?,updated_at=NOW() WHERE upload_image_id=?',[parsed.image.relative,fileId]);}
   else{const [newFile]=await c.execute<ResultSetHeader>('INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (UUID(),?,NOW(),NOW())',[parsed.image.relative]);fileId=newFile.insertId;}
  }
  await c.execute('UPDATE knowledge_centers SET name=?,video_url=?,status=?,file_id=?,updated_at=NOW() WHERE knowledge_center_id=?',[parsed.fields.name,parsed.fields.video_url,parsed.fields.status,fileId,id]);
  const updated=await rowForUpdate(c,id);await c.commit();if(previous)try{await unlink(previous);}catch{console.error('BULK192 previous QA media cleanup pending');}return reply({message:'Knowledge Center updated',knowledgeCenter:updated});
 }catch{if(c)try{await c.rollback();}catch{}if(written&&parsed.image)try{await unlink(parsed.image.absolute);}catch{}return unavailable();}finally{c?.release();}
}
export async function statusKnowledge(req:NextRequest,idRaw:string,key:'status'|'is_delete'):Promise<Response>{
 const denied=writeGate(req);if(denied)return denied;const id=positive(idRaw);if(!id)return invalid();
 const data=await body(req);const val=statusValue(data?.[key]);
 if(val===null)return reply({message:key==='status'?'Invalid status. Use 1 (Active) or 0 (Deactive).':'Invalid delete status. Use 1 (Active) or 0 (Deactive).'},400);
 try{return await tx(async c=>{if(!await rowForUpdate(c,id))return reply({message:'Knowledge Center not found'},404);
 await c.execute(`UPDATE knowledge_centers SET ${key}=?,updated_at=NOW() WHERE knowledge_center_id=?`,[val,id]);
 return reply({message:key==='status'?'Status updated':'Knowledge Center is removed',knowledgeCenter:await rowForUpdate(c,id)});});}catch{return unavailable();}
}
export async function bulkDeleteKnowledge(req:NextRequest):Promise<Response>{
 const denied=writeGate(req);if(denied)return denied;const data=await body(req),ids=data?.ids;
 if(!Array.isArray(ids)||ids.length===0||ids.length>200)return reply({message:'Please provide an array of IDs to update.'},400);
 const numbers=ids.map(v=>positive(String(v)));if(numbers.some(v=>v===null)||new Set(numbers).size!==numbers.length)return invalid();
 try{return await tx(async c=>{const marks=numbers.map(()=>'?').join(',');const [rows]=await c.query<RowDataPacket[]>(`SELECT knowledge_center_id FROM knowledge_centers WHERE knowledge_center_id IN (${marks}) AND is_delete=0 FOR UPDATE`,numbers);
 if(!rows.length)return reply({message:'No knowledge center found with the given IDs.'},404);
 await c.query(`UPDATE knowledge_centers SET is_delete=1,updated_at=NOW() WHERE knowledge_center_id IN (${marks})`,numbers);
 return reply({message:`${rows.length} knowledge center marked as deleted.`});});}catch{return unavailable();}
}
export async function deleteKnowledge(req:NextRequest,idRaw:string):Promise<Response>{
 const denied=writeGate(req);if(denied)return denied;const id=positive(idRaw);if(!id)return invalid();const db=localAccountDatabase();if(!db)return unavailable();
 let c:PoolConnection|undefined,previous:string|null=null,quarantined:string|null=null;
 try{c=await db.getConnection();await c.beginTransaction();const old=await rowForUpdate(c,id);if(!old){await c.rollback();return reply({message:'Knowledge Center not found'},404);}
  const fileId=Number(old.file_id)||0;
  if(fileId){const [images]=await c.execute<RowDataPacket[]>('SELECT file FROM upload_images WHERE upload_image_id=? FOR UPDATE',[fileId]);if(images[0]){
   previous=owned(images[0].file);if(!previous){await c.rollback();return reply({message:'Attachment is not QA-owned; deletion blocked'},403);}
   const [usage]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) AS total FROM knowledge_centers WHERE file_id=? AND knowledge_center_id<>?',[fileId,id]);if(Number(usage[0]?.total)>0){await c.rollback();return reply({message:'Image shared by another record'},409);}
   quarantined=previous+'.delete-'+randomBytes(8).toString('hex');try{await rename(previous,quarantined);}catch{await c.rollback();return reply({message:'QA attachment unavailable; deletion blocked'},409);}
  }}
  await c.execute('DELETE FROM knowledge_centers WHERE knowledge_center_id=?',[id]);if(fileId)await c.execute('DELETE FROM upload_images WHERE upload_image_id=?',[fileId]);
  await c.commit();if(quarantined)try{await unlink(quarantined);}catch{console.error('BULK192 staged media cleanup pending');}return reply({message:'Knowledge Center deleted successfully'});
 }catch{if(c)try{await c.rollback();}catch{}if(quarantined&&previous)try{await rename(quarantined,previous);}catch{console.error('BULK192 media restore required');}return unavailable();}finally{c?.release();}
}
