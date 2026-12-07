/** BULK190 QA-only mutations. Existing GET exports remain unchanged. */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import 'server-only';
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {randomUUID} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
type V=string|number|null;
type Row=RowDataPacket;
const out=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}});
const idOf=(v:unknown):number|null=>/^[1-9]\d{0,12}$/.test(String(v??''))&&Number.isSafeInteger(Number(v))?Number(v):null;
function guarded(req:NextRequest):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 const db=(process.env.DB_NAME??'').trim();const host=(process.env.DB_HOST??'').trim().toLowerCase();
 if(process.env.NODE_ENV==='production'||process.env.BULK190_WRITES_ENABLED!=='1'||process.env.BULK190_QA_DB_ACK!==db||!/(?:^|[-_])(qa|test|sandbox)(?:[-_]|$)/i.test(db)||!['localhost','127.0.0.1','::1'].includes(host))return out({message:'BULK190 mutations disabled outside isolated QA database'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return out({message:'Same-origin request required'},403);
 if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return out({message:'Admin session required'},401);
 return null;
}
async function json(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!req.headers.get('content-type')?.includes('application/json')||Number(req.headers.get('content-length')||0)>65536)return null;
 try{const obj:unknown=await req.json();return obj&&typeof obj==='object'&&!Array.isArray(obj)?obj as Record<string,unknown>:null;}catch{return null;}
}
const rows=async(c:PoolConnection,s:string,a:V[]=[]):Promise<Row[]>=>{const [r]=await c.execute<Row[]>(s,a);return r;};
const execute=async(c:PoolConnection,s:string,a:V[]=[]):Promise<ResultSetHeader>=>{const [r]=await c.execute<ResultSetHeader>(s,a);return r;};
const fail=(err:unknown)=>{console.error('BULK190 mutation failed',err instanceof Error?err.message:'unknown');return out({message:'Database operation failed'},500);};
async function transaction(fn:(c:PoolConnection)=>Promise<Response>):Promise<Response>{
 const db=localAccountDatabase();if(!db)return out({message:'Local QA database unavailable'},503);
 let c:PoolConnection|undefined;
 try{c=await db.getConnection();await c.beginTransaction();const result=await fn(c);if(result.status>=400){await c.rollback();return result;}await c.commit();return result;}
 catch(e){if(c)try{await c.rollback();}catch{}return fail(e);}finally{c?.release();}
}

import {randomBytes} from 'node:crypto';
import {resolve,join,isAbsolute,sep,extname} from 'node:path';
import {mkdir,writeFile,unlink,realpath,rename} from 'node:fs/promises';
function qaRoot():string|null{
 const input=(productionWritesEnabled()?(process.env.SOURCEINDIA_UPLOAD_ROOT??''):(process.env.BULK190_QA_UPLOAD_ROOT??'')).trim();
 if(!input||!isAbsolute(input))return null;
 const root=resolve(input),project=resolve(process.cwd());
 if(root.length<12||root===project||root.startsWith(project+sep)||root===resolve('/'))return null;
 if(!productionWritesEnabled()&&!root.split(/[\\/]/).some(part=>/^(qa|test|sandbox)([-_].*)?$/i.test(part)))return null;
 return root;
}
type Media={path:string;name:string;bytes:Buffer};
async function image(form:FormData):Promise<Media|null>{const input=form.get('meta_image');if(input===null||input==='')return null;if(!(input instanceof File)||input.size<1||input.size>5*1024*1024)throw Error('Invalid image');const ext=extname(input.name).toLowerCase();if(!['.png','.jpg','.jpeg','.webp'].includes(ext))throw Error('Unsupported image');const bytes=Buffer.from(await input.arrayBuffer());const valid=ext==='.png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):(ext==='.webp'?bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP':bytes[0]===255&&bytes[1]===216&&bytes[2]===255);if(!valid)throw Error('Image signature mismatch');const name='si190-'+randomBytes(16).toString('hex')+ext;return {name,path:'upload/seo/'+name,bytes};}
async function input(req:NextRequest):Promise<{data:Record<string,V>;media:Media|null}|null>{
 const mime=req.headers.get('content-type')??'';let b:Record<string,unknown>={},media:Media|null=null;
 if(mime.includes('multipart/form-data')){if(Number(req.headers.get('content-length')||0)>6*1024*1024)return null;try{const f=await req.formData();for(const key of ['title','slug','meta_title','meta_keywords','meta_description']){const val=f.get(key);if(val!==null){if(typeof val!=='string')return null;b[key]=val;}}media=await image(f);}catch{return null;}}
 else if(mime.includes('application/json')){const parsed=await json(req);if(!parsed)return null;b=parsed;}else return null;
 const allowed=['title','slug','meta_title','meta_keywords','meta_description'];if(Object.keys(b).some(k=>!allowed.includes(k)))return null;const data:Record<string,V>={};for(const k of allowed)if(k in b){const val=b[k];if(val!==null&&(typeof val!=='string'||val.length>20000||(k==='title'||k==='slug')&&val.length>255))return null;data[k]=val as V;}return {data,media};
}
function mediaAllowed(media:Media|null):boolean{return !media||qaRoot()!==null;}
async function saveMedia(media:Media):Promise<string>{const root=qaRoot();if(!root)throw Error('QA storage required');const dir=join(root,'upload','seo');await mkdir(dir,{recursive:true});const realRoot=await realpath(root),realDir=await realpath(dir);if(!realDir.startsWith(realRoot+sep))throw Error('Outside QA storage');const path=join(realDir,media.name);await writeFile(path,media.bytes,{flag:'wx',mode:0o600});return path;}
function ownedPath(value:unknown):string|null{const root=qaRoot();if(!root||typeof value!=='string'||!/^upload\/seo\/si190-[0-9a-f]{32}\.(png|jpg|jpeg|webp)$/.test(value))return null;return join(root,...value.split('/'));}
const get=async(c:PoolConnection,id:number,lock=false)=>{const [r]=await rows(c,'SELECT seo_page_id AS id,uuid,title,slug,meta_title,meta_keywords,meta_description,meta_image,created_at,updated_at FROM seo_pages WHERE seo_page_id=?'+(lock?' FOR UPDATE':''),[id]);return r??null;};
const insertKeys=['title','slug','meta_title','meta_keywords','meta_description'] as const;
export async function createSeo(req:NextRequest):Promise<Response>{const denied=guarded(req);if(denied)return denied;const b=await input(req);if(!b)return out({message:'Invalid SEO input'},400);if(!mediaAllowed(b.media))return out({message:'Isolated QA upload storage required'},403);
 const db=localAccountDatabase();if(!db)return out({message:'Local QA database unavailable'},503);let c:PoolConnection|undefined,uploaded:string|undefined;
 try{c=await db.getConnection();await c.beginTransaction();if(b.media)uploaded=await saveMedia(b.media);const fields=insertKeys.map(k=>b.data[k]??null);
 const r=await execute(c,'INSERT INTO seo_pages (uuid,title,slug,meta_title,meta_keywords,meta_description,meta_image,created_at,updated_at) VALUES (?,?,?,?,?,?,?,NOW(),NOW())',[randomUUID(),...fields,b.media?.path??null]);const seoPages=await get(c,r.insertId);await c.commit();return out({message:'Seo Pages created',seoPages},201);
 }catch(e){if(c)try{await c.rollback();}catch{}if(uploaded)try{await unlink(uploaded);}catch{}return fail(e);}finally{c?.release();}}
export async function updateSeo(req:NextRequest,rawId:string):Promise<Response>{const denied=guarded(req);if(denied)return denied;const id=idOf(rawId);if(!id)return out({message:'Invalid SEO id'},400);const b=await input(req);if(!b)return out({message:'Invalid SEO input'},400);if(!mediaAllowed(b.media))return out({message:'Isolated QA upload storage required'},403);
 const db=localAccountDatabase();if(!db)return out({message:'Local QA database unavailable'},503);let c:PoolConnection|undefined,uploaded:string|undefined;let old:string|null=null;
 try{c=await db.getConnection();await c.beginTransaction();const prev=await get(c,id,true);if(!prev){await c.rollback();return out({message:'Seo Pagess not found'},404);}
  if(b.media&&prev.meta_image){old=ownedPath(prev.meta_image);/* Legacy media is not owned by this upload root and must not be deleted. */}
  if(b.media)uploaded=await saveMedia(b.media);
  const d:Record<string,V>={...b.data,...(b.media?{meta_image:b.media.path}:{})};const keys=Object.keys(d);if(!keys.length){await c.rollback();return out({message:'No fields supplied'},400);}
  await execute(c,`UPDATE seo_pages SET ${keys.map(k=>k+'=?').join(',')},updated_at=NOW() WHERE seo_page_id=?`,[...keys.map(k=>d[k]??null),id]);const seoPages=await get(c,id);await c.commit();
  if(old)try{await unlink(old);}catch(e){console.error('BULK190 old QA image cleanup pending',e);}return out({message:'Seo Pages updated',seoPages});
 }catch(e){if(c)try{await c.rollback();}catch{}if(uploaded)try{await unlink(uploaded);}catch{}return fail(e);}finally{c?.release();}}
export async function deleteSeo(req:NextRequest,rawId:string):Promise<Response>{const denied=guarded(req);if(denied)return denied;const id=idOf(rawId);if(!id)return out({message:'Invalid SEO id'},400);
 const db=localAccountDatabase();if(!db)return out({message:'Local QA database unavailable'},503);let c:PoolConnection|undefined,staged:string|null=null,original:string|null=null;
 try{c=await db.getConnection();await c.beginTransaction();const row=await get(c,id,true);if(!row){await c.rollback();return out({message:'Seo Pages not found'},404);}
  if(row.meta_image){original=ownedPath(row.meta_image);if(original){staged=original+'.delete-'+randomBytes(8).toString('hex');await rename(original,staged);}}
  await execute(c,'DELETE FROM seo_pages WHERE seo_page_id=?',[id]);await c.commit();if(staged)try{await unlink(staged);}catch(e){console.error('BULK190 staged image cleanup pending',e);}return out({message:'Seo Pages deleted successfully'});
 }catch(e){if(c)try{await c.rollback();}catch{}if(staged&&original)try{await rename(staged,original);}catch(restore){console.error('BULK190 critical SEO image restore error',restore);}return fail(e);}finally{c?.release();}}