import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import 'server-only';
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {randomUUID,randomBytes} from 'node:crypto';
import {resolve,isAbsolute,sep,join,extname} from 'node:path';
import {mkdir,writeFile,unlink,rename} from 'node:fs/promises';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
type V=string|number|null;
type Row=RowDataPacket;
const out=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}});
const validId=(v:unknown)=>/^[1-9]\d{0,12}$/.test(String(v??''))&&Number.isSafeInteger(Number(v))?Number(v):null;
function guard(req:NextRequest):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 const db=(process.env.DB_NAME||'').trim(), host=(process.env.DB_HOST||'').trim().toLowerCase();
 if(process.env.NODE_ENV==='production'||process.env.BULK191_WRITES_ENABLED!=='1'||process.env.BULK191_QA_DB_ACK!==db||!/(?:^|[-_])(qa|test|sandbox)(?:[-_]|$)/i.test(db)||!['localhost','127.0.0.1','::1'].includes(host))return out({message:'BULK191 mutations disabled outside isolated QA database'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return out({message:'Same-origin request required'},403);
 if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return out({message:'Admin session required'},401);
 return null;
}
async function bodyJson(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!req.headers.get('content-type')?.toLowerCase().includes('application/json')||Number(req.headers.get('content-length')||0)>65536)return null;
 try{const data:unknown=await req.json();return data&&typeof data==='object'&&!Array.isArray(data)?data as Record<string,unknown>:null;}catch{return null;}
}
const query=async(c:PoolConnection,s:string,a:V[]=[]):Promise<Row[]>=>{const [rows]=await c.execute<Row[]>(s,a);return rows;};
const exec=async(c:PoolConnection,s:string,a:V[]=[]):Promise<ResultSetHeader>=>{const [result]=await c.execute<ResultSetHeader>(s,a);return result;};
const error=(e:unknown)=>{console.error('BULK191 SQL error',e instanceof Error?e.message:'unknown');return out({message:'Database operation failed'},500);};
async function transaction(fn:(c:PoolConnection)=>Promise<Response>){const pool=localAccountDatabase();if(!pool)return out({message:'Local QA database unavailable'},503);let c:PoolConnection|undefined;
 try{c=await pool.getConnection();await c.beginTransaction();const response=await fn(c);if(response.status>=400){await c.rollback();return response;}await c.commit();return response;}
 catch(e){if(c)try{await c.rollback();}catch{}return error(e);}finally{c?.release();}}
function imageRoot():string|null{const raw=process.env.BULK191_QA_UPLOAD_ROOT||'';if(!isAbsolute(raw))return null;const root=resolve(raw),cwd=resolve(process.cwd());if(root.length<12||root===cwd||root.startsWith(cwd+sep)||!root.split(/[\\/]/).some(x=>/^(qa|test|sandbox)([-_].*)?$/i.test(x)))return null;return root;}
function ownedFile(file:unknown):string|null{const root=imageRoot();if(!root||typeof file!=='string'||!/^upload\/coreactivity\/si191-[a-f0-9]{32}\.(png|jpg|webp)$/.test(file))return null;return join(root,file);}
async function parseForm(req:NextRequest):Promise<{fields:Record<string,unknown>;file:File|null}|null>{
 if(!req.headers.get('content-type')?.toLowerCase().includes('multipart/form-data'))return null;
 if(Number(req.headers.get('content-length')||0)>6*1024*1024)return null;
 try{const form=await req.formData();const fields:Record<string,unknown>={};for(const k of ['name','color','status']){const val=form.get(k);if(typeof val==='string')fields[k]=val;}const candidate=form.get('file');if(candidate!==null&&!(candidate instanceof File))return null;return {fields,file:candidate as File|null};}catch{return null;}
}
async function mediaFile(file:File):Promise<{path:string;absolute:string;bytes:Buffer}|null>{
 const root=imageRoot();if(!root||file.size===0||file.size>5*1024*1024)return null;
 const bytes=Buffer.from(await file.arrayBuffer());const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));const jpg=bytes.subarray(0,3).equals(Buffer.from([255,216,255]));const webp=bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
 const extension=png?'png':jpg?'jpg':webp?'webp':null;if(!extension)return null;
 const relative='upload/coreactivity/si191-'+randomBytes(16).toString('hex')+'.'+extension;
 return {path:relative,absolute:join(root,relative),bytes};
}
async function core(c:PoolConnection,id:number,lock=false){const [row]=await query(c,'SELECT core_activity_id AS id,uuid,name,color,status,file_id,is_delete,created_at,updated_at FROM core_activities WHERE core_activity_id=?'+(lock?' FOR UPDATE':''),[id]);return row??null;}
async function coreResponse(c:PoolConnection,id:number){const [row]=await query(c,'SELECT c.core_activity_id AS id,c.uuid,c.name,c.color,c.status,c.file_id,c.is_delete,c.created_at,c.updated_at,i.file AS file_name FROM core_activities c LEFT JOIN upload_images i ON i.upload_image_id=c.file_id WHERE c.core_activity_id=?',[id]);return row??null;}
function values(b:Record<string,unknown>,partial=false):{data:Record<string,V>;problem?:string}{const data:Record<string,V>={};if(Object.keys(b).some(x=>!['name','color','status'].includes(x)))return {data,problem:'Unsupported field'};
 if('name'in b){if(typeof b.name!=='string'||!b.name.trim()||b.name.length>255)return {data,problem:'Invalid name'};data.name=b.name.trim();}
 if('color'in b){const color=validId(b.color);if(!color)return {data,problem:'Invalid color'};data.color=color;}
 if('status'in b){const v=b.status==='1'?1:b.status==='0'?0:b.status;if(v!==0&&v!==1)return {data,problem:'Invalid status'};data.status=v;}
 if(!partial&&(!data.name||!data.color))return {data,problem:'name and color required'};
 if(partial&&!Object.keys(data).length)return {data,problem:'No fields supplied'};
 if(!partial&&!('status'in data))data.status=1;
 return {data};}
async function isColor(c:PoolConnection,v:V){return (await query(c,'SELECT color_id FROM colors WHERE color_id=? LIMIT 1',[v])).length>0;}

export async function createCore(req:NextRequest):Promise<Response>{const denial=guard(req);if(denial)return denial;const content=req.headers.get('content-type')||'';let fields:Record<string,unknown>,media:File|null=null;
 if(content.includes('multipart/form-data')){const parsed=await parseForm(req);if(!parsed)return out({message:'Invalid multipart form'},400);fields=parsed.fields;media=parsed.file;}
 else{const body=await bodyJson(req);if(!body)return out({message:'Invalid JSON body'},400);fields=body;}
 const parsed=values(fields);if(parsed.problem)return out({message:parsed.problem},400);const upload=media?await mediaFile(media):null;if(media&&!upload)return out({message:'Invalid QA image or storage not configured'},400);
 const db=localAccountDatabase();if(!db)return out({message:'Local QA database unavailable'},503);let conn:PoolConnection|undefined,uploaded=false;
 try{conn=await db.getConnection();await conn.beginTransaction();if(!await isColor(conn,parsed.data.color!)){await conn.rollback();return out({message:'Color not found'},400);}
 if(upload){await mkdir(resolve(upload.absolute,'..'),{recursive:true});await writeFile(upload.absolute,upload.bytes,{flag:'wx'});uploaded=true;}
 let fileId=0;if(upload){const added=await exec(conn,'INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (?,?,NOW(),NOW())',[randomUUID(),upload.path]);fileId=added.insertId;}
 const inserted=await exec(conn,'INSERT INTO core_activities (uuid,name,color,status,file_id,is_delete,created_at,updated_at) VALUES (?,?,?,?,?,0,NOW(),NOW())',[randomUUID(),parsed.data.name!,parsed.data.color!,parsed.data.status!,fileId]);const data=await coreResponse(conn,inserted.insertId);await conn.commit();return out({message:'Core activity created',coreActivity:data},201);
 }catch(e){if(conn)try{await conn.rollback();}catch{}if(upload&&uploaded)try{await unlink(upload.absolute);}catch{}return error(e);}finally{conn?.release();}}
export async function updateCore(req:NextRequest,rawId:string):Promise<Response>{const denial=guard(req);if(denial)return denial;const id=validId(rawId);if(!id)return out({message:'Invalid core activity id'},400);
 const content=req.headers.get('content-type')||'';let fields:Record<string,unknown>,media:File|null=null;
 if(content.includes('multipart/form-data')){const parsed=await parseForm(req);if(!parsed)return out({message:'Invalid multipart form'},400);fields=parsed.fields;media=parsed.file;}
 else{const body=await bodyJson(req);if(!body)return out({message:'Invalid JSON body'},400);fields=body;}
 if(media&&!Object.keys(fields).length)fields={name:'__KEEP__'};const parsed=values(fields,true);if(parsed.problem)return out({message:parsed.problem},400);if(parsed.data.name==='__KEEP__')delete parsed.data.name;
 const upload=media?await mediaFile(media):null;if(media&&!upload)return out({message:'Invalid QA image or storage not configured'},400);
 const db=localAccountDatabase();if(!db)return out({message:'Local QA database unavailable'},503);let conn:PoolConnection|undefined,uploaded=false,previous:string|null=null;
 try{conn=await db.getConnection();await conn.beginTransaction();const existing=await core(conn,id,true);if(!existing){await conn.rollback();return out({message:'Core activity not found'},404);}
 if(parsed.data.color&&!await isColor(conn,parsed.data.color)){await conn.rollback();return out({message:'Color not found'},400);}
 if(upload){if(existing.file_id){const [old]=await query(conn,'SELECT file FROM upload_images WHERE upload_image_id=? FOR UPDATE',[existing.file_id]);if(old){previous=ownedFile(old.file);if(!previous){await conn.rollback();return out({message:'Existing image outside QA-owned storage'},403);}}}
 await mkdir(resolve(upload.absolute,'..'),{recursive:true});await writeFile(upload.absolute,upload.bytes,{flag:'wx'});uploaded=true;
 if(existing.file_id){await exec(conn,'UPDATE upload_images SET file=?,updated_at=NOW() WHERE upload_image_id=?',[upload.path,existing.file_id]);}
 else{const added=await exec(conn,'INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (?,?,NOW(),NOW())',[randomUUID(),upload.path]);parsed.data.file_id=added.insertId;}}
 const keys=Object.keys(parsed.data);if(keys.length)await exec(conn,`UPDATE core_activities SET ${keys.map(k=>k+'=?').join(',')},updated_at=NOW() WHERE core_activity_id=?`,[...keys.map(k=>parsed.data[k]),id]);
 const data=await coreResponse(conn,id);await conn.commit();if(previous)try{await unlink(previous);}catch(e){console.error('BULK191 old QA media cleanup pending',e);}return out({message:'Core activity updated',coreActivity:data});
 }catch(e){if(conn)try{await conn.rollback();}catch{}if(upload&&uploaded)try{await unlink(upload.absolute);}catch{}return error(e);}finally{conn?.release();}}
export async function deleteCore(req:NextRequest,rawId:string):Promise<Response>{const denial=guard(req);if(denial)return denial;const id=validId(rawId);if(!id)return out({message:'Invalid core activity id'},400);
 const db=localAccountDatabase();if(!db)return out({message:'Local QA database unavailable'},503);let conn:PoolConnection|undefined,original:string|null=null,quarantine:string|null=null;
 try{conn=await db.getConnection();await conn.beginTransaction();const existing=await core(conn,id,true);if(!existing){await conn.rollback();return out({message:'Core activity not found'},404);}
 if(existing.file_id){const [img]=await query(conn,'SELECT file FROM upload_images WHERE upload_image_id=? FOR UPDATE',[existing.file_id]);if(img){original=ownedFile(img.file);if(!original){await conn.rollback();return out({message:'Existing image outside QA-owned storage'},403);}quarantine=original+'.delete-'+randomBytes(8).toString('hex');await rename(original,quarantine);}}
 // Refuse destructive deletes while used by child activity/company records.
 const [usage]=await query(conn,'SELECT (SELECT COUNT(*) FROM activities WHERE coreactivity=?) AS activities, (SELECT COUNT(*) FROM company_info WHERE core_activity=?) AS companies',[id,id]);if(Number(usage?.activities)>0||Number(usage?.companies)>0){await conn.rollback();if(quarantine&&original)await rename(quarantine,original);return out({message:'Core activity is referenced; delete blocked'},409);}
 await exec(conn,'DELETE FROM core_activities WHERE core_activity_id=?',[id]);if(existing.file_id)await exec(conn,'DELETE FROM upload_images WHERE upload_image_id=?',[existing.file_id]);await conn.commit();if(quarantine)try{await unlink(quarantine);}catch(e){console.error('BULK191 staged QA media cleanup pending',e);}return out({message:'Core activity deleted successfully'});
 }catch(e){if(conn)try{await conn.rollback();}catch{}if(quarantine&&original)try{await rename(quarantine,original);}catch(restore){console.error('BULK191 restore required',restore);}return error(e);}finally{conn?.release();}}
export async function deleteSelectedCore(req:NextRequest):Promise<Response>{const denial=guard(req);if(denial)return denial;const body=await bodyJson(req);if(!body||!Array.isArray(body.ids)||body.ids.length===0||body.ids.length>100)return out({message:'Please provide an array of IDs to update.'},400);
 const ids=body.ids.map(validId);if(ids.some(x=>x===null))return out({message:'Invalid IDs'},400);const unique=[...new Set(ids as number[])];return transaction(async c=>{const rows=await query(c,`SELECT core_activity_id FROM core_activities WHERE core_activity_id IN (${unique.map(()=>'?').join(',')}) AND is_delete=0 FOR UPDATE`,unique);if(!rows.length)return out({message:'No core activity found with the given IDs.'},404);await exec(c,`UPDATE core_activities SET is_delete=1,updated_at=NOW() WHERE core_activity_id IN (${unique.map(()=>'?').join(',')})`,unique);return out({message:`${rows.length} core activity marked as deleted.`});});}
export async function patchCore(req:NextRequest,rawId:string,field:'status'|'is_delete'):Promise<Response>{const denial=guard(req);if(denial)return denial;const id=validId(rawId);if(!id)return out({message:'Invalid core activity id'},400);const body=await bodyJson(req);if(!body||(body[field]!==0&&body[field]!==1))return out({message:field==='status'?'Invalid status. Use 1 (Active) or 0 (Deactive).':'Invalid delete status. Use 1 (Active) or 0 (Deactive).'},400);
 return transaction(async c=>{if(!await core(c,id,true))return out({message:'Core activity not found'},404);await exec(c,`UPDATE core_activities SET ${field}=?,updated_at=NOW() WHERE core_activity_id=?`,[body[field] as number,id]);return out({message:field==='status'?'Status updated':'Core activity is removed',coreActivity:await coreResponse(c,id)});});}
export async function patchActivityDelete(req:NextRequest,rawId:string):Promise<Response>{const denial=guard(req);if(denial)return denial;const id=validId(rawId);if(!id)return out({message:'Invalid activity id'},400);const b=await bodyJson(req);if(!b||(b.is_delete!==0&&b.is_delete!==1))return out({message:'Invalid delete status. Use 1 (Active) or 0 (Deactive).'},400);
 return transaction(async c=>{const [row]=await query(c,'SELECT activity_id FROM activities WHERE activity_id=? FOR UPDATE',[id]);if(!row)return out({message:'Activity not found'},404);await exec(c,'UPDATE activities SET is_delete=?,updated_at=NOW() WHERE activity_id=?',[b.is_delete as number,id]);const [activity]=await query(c,'SELECT activity_id AS id,uuid,name,coreactivity,status,is_delete,created_at,updated_at FROM activities WHERE activity_id=?',[id]);return out({message:'Activity is removed',activity});});}
