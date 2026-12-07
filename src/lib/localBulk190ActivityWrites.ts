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

const names=['name','coreactivity','status'] as const;
function values(b:Record<string,unknown>,partial=false):{data:Record<string,V>,error?:string}{
 if(Object.keys(b).some(k=>!names.includes(k as typeof names[number])))return {data:{},error:'Unsupported field'};
 const d:Record<string,V>={};for(const k of names){if(!(k in b))continue;const v=b[k];if(k==='name'){if(typeof v!=='string'||!v.trim()||v.length>255)return {data:{},error:'Invalid name'};d.name=v.trim();}
 else if(k==='coreactivity'){const id=idOf(v);if(!id)return {data:{},error:'Invalid coreactivity'};d.coreactivity=id;}
 else {if(v!==0&&v!==1)return {data:{},error:'Invalid status'};d.status=v;}}
 if(!partial&&(!d.name||!d.coreactivity))return {data:{},error:'name and coreactivity are required'};
 if(!partial&&!('status' in d))d.status=1;
 if(partial&&!Object.keys(d).length)return {data:{},error:'No values supplied'};
 return {data:d};
}
const activity=async(c:PoolConnection,id:number,lock=false)=>{const [row]=await rows(c,'SELECT activity_id AS id,uuid,name,coreactivity,status,is_delete,created_at,updated_at FROM activities WHERE activity_id=?'+(lock?' FOR UPDATE':''),[id]);return row??null;};
const coreExists=async(c:PoolConnection,id:number)=>Boolean((await rows(c,'SELECT core_activity_id FROM core_activities WHERE core_activity_id=? LIMIT 1',[id])).length);
export async function createActivity(req:NextRequest):Promise<Response>{const denied=guarded(req);if(denied)return denied;const b=await json(req);if(!b)return out({message:'Invalid JSON body'},400);const {data,error}=values(b);if(error)return out({message:error},400);
 return transaction(async c=>{if(!await coreExists(c,data.coreactivity as number))return out({message:'Core activity not found'},400);
 const r=await execute(c,'INSERT INTO activities (uuid,name,coreactivity,status,is_delete,created_at,updated_at) VALUES (?,?,?,?,0,NOW(),NOW())',[randomUUID(),data.name,data.coreactivity,data.status]);return out({message:'Activity created',activity:await activity(c,r.insertId)},201);});}
export async function updateActivity(req:NextRequest,rawId:string):Promise<Response>{const denied=guarded(req);if(denied)return denied;const id=idOf(rawId);if(!id)return out({message:'Invalid activity id'},400);const b=await json(req);if(!b)return out({message:'Invalid JSON body'},400);const {data,error}=values(b,true);if(error)return out({message:error},400);
 return transaction(async c=>{if(!await activity(c,id,true))return out({message:'Activity not found'},404);if(data.coreactivity&&!await coreExists(c,data.coreactivity as number))return out({message:'Core activity not found'},400);
 const keys=Object.keys(data);await execute(c,`UPDATE activities SET ${keys.map(k=>k+'=?').join(',')},updated_at=NOW() WHERE activity_id=?`,[...keys.map(k=>data[k]),id]);return out({message:'Activity updated',activity:await activity(c,id)});});}
export async function deleteActivity(req:NextRequest,rawId:string):Promise<Response>{const denied=guarded(req);if(denied)return denied;const id=idOf(rawId);if(!id)return out({message:'Invalid activity id'},400);
 return transaction(async c=>{if(!await activity(c,id,true))return out({message:'Activity not found'},404);await execute(c,'DELETE FROM activities WHERE activity_id=?',[id]);return out({message:'Activity deleted successfully'});});}
export async function deleteSelectedActivity(req:NextRequest):Promise<Response>{const denied=guarded(req);if(denied)return denied;const b=await json(req);if(!b)return out({message:'Invalid JSON body'},400);if(!Array.isArray(b.ids)||b.ids.length===0||b.ids.length>100)return out({message:'Please provide an array of IDs to update.'},400);const parsed=b.ids.map(idOf);if(parsed.some(x=>x===null))return out({message:'Invalid activity IDs'},400);const ids=[...new Set(parsed as number[])];
 return transaction(async c=>{const found=await rows(c,`SELECT activity_id FROM activities WHERE activity_id IN (${ids.map(()=>'?').join(',')}) AND is_delete=0 FOR UPDATE`,ids);if(!found.length)return out({message:'No activities found with the given IDs.'},404);await execute(c,`UPDATE activities SET is_delete=1,updated_at=NOW() WHERE activity_id IN (${ids.map(()=>'?').join(',')})`,ids);return out({message:`${found.length} activities marked as deleted.`});});}
export async function activityStatus(req:NextRequest,rawId:string):Promise<Response>{const denied=guarded(req);if(denied)return denied;const id=idOf(rawId);if(!id)return out({message:'Invalid activity id'},400);const b=await json(req);if(!b)return out({message:'Invalid JSON body'},400);if(b.status!==0&&b.status!==1)return out({message:'Invalid status. Use 1 (Active) or 0 (Deactive).'},400);
 return transaction(async c=>{if(!await activity(c,id,true))return out({message:'Activity not found'},404);await execute(c,'UPDATE activities SET status=?,updated_at=NOW() WHERE activity_id=?',[b.status as number,id]);return out({message:'Status updated',activity:await activity(c,id)});});}
