/** BULK147 Registrations — native Express-shape reads and QA-guarded mutations.
 * Original source: legacy/sourceindia-express/controllers/registrationsController.js
 * Writes are disabled against the original database; authorized QA parity is deferred.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {RowDataPacket, PoolConnection} from 'mysql2/promise';
import {timingSafeEqual} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const respond = (data:unknown, status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const unavailable = () => respond({error:'Local database unavailable'},503);
const invalidId = (value:string) => !/^[1-9]\d{0,14}$/.test(value)||!Number.isSafeInteger(Number(value)) ? null : Number(value);
const select = `r.registration_id AS id,r.category,r.name,r.designation,r.organization,r.email,r.mobile,s.name AS state_name,c.name AS city_name,r.created_at,r.updated_at`;
const joins = `FROM registrations r LEFT JOIN states s ON s.state_id=r.state LEFT JOIN cities c ON c.city_id=r.city`;
const db = () => localAccountDatabase();
interface RegistrationRow extends RowDataPacket { id:number; category:string; name:string|null; designation:string; organization:string; email:string; mobile:string|null; state_name:string|null; city_name:string|null; created_at:Date|string; updated_at:Date|string; }
interface CountRow extends RowDataPacket { total:number; }

function gate(req:NextRequest, env:NodeJS.ProcessEnv=process.env):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 if(env.NODE_ENV==='production'||env.SOURCEINDIA_REGISTRATIONS_QA_WRITES_ENABLED!=='1')return respond({message:'Registration writes disabled.'},403);
 const name=env.DB_NAME??'',host=(env.DB_HOST??'').toLowerCase();
 if(!name||name!==env.SOURCEINDIA_REGISTRATIONS_QA_DB_NAME||!/(qa|test|sandbox)/i.test(name)||!['localhost','127.0.0.1','::1'].includes(host))return respond({message:'Isolated QA database required.'},403);
 const secret=env.SOURCEINDIA_REGISTRATIONS_QA_TOKEN??'',authorization=req.headers.get('authorization')??'';
 const received=authorization.startsWith('Bearer ')?authorization.slice(7):'';
 if(secret.length<32||Buffer.byteLength(secret)!==Buffer.byteLength(received)||!timingSafeEqual(Buffer.from(secret),Buffer.from(received)))return respond({message:'QA authorization required.'},401);
 const origin=req.headers.get('origin');
 if(origin){try{if(new URL(origin).origin!==new URL(req.url).origin)return respond({message:'Origin denied.'},403);}catch{return respond({message:'Origin denied.'},403);}}
 return null;
}
async function payload(req:NextRequest):Promise<Record<string,unknown>|null>{
 const length=Number(req.headers.get('content-length')??0);if(!Number.isFinite(length)||length>16384)return null;
 const type=req.headers.get('content-type')??'';
 try{
  if(type.startsWith('application/json')){const value:unknown=await req.json();return value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null;}
  if(type.startsWith('application/x-www-form-urlencoded')){const text=await req.text();if(text.length>16384)return null;const result:Record<string,unknown>={};for(const [key,value] of new URLSearchParams(text)){if(Object.hasOwn(result,key))return null;result[key]=value;}return result;}
 }catch{return null;}
 return null;
}
async function transaction<T>(run:(conn:PoolConnection)=>Promise<T>):Promise<T>{
 const pool=db();if(!pool)throw Error('NO_DB');const conn=await pool.getConnection();
 try{await conn.beginTransaction();const answer=await run(conn);await conn.commit();return answer;}
 catch(error){await conn.rollback();throw error;}
 finally{conn.release();}
}
function isoMaybe(value:Date|string|null){if(value===null)return null;if(value instanceof Date)return value.toISOString();return value;}
function mapped(row:RegistrationRow){return {id:row.id,category:row.category,name:row.name,designation:row.designation,organization:row.organization,email:row.email,mobile:row.mobile,state_name:row.state_name,city_name:row.city_name,created_at:isoMaybe(row.created_at),updated_at:isoMaybe(row.updated_at)};}
export async function listRegistrations(){const pool=db();if(!pool)return unavailable();try{const [rows]=await pool.query<RegistrationRow[]>(`SELECT ${select} ${joins} ORDER BY r.registration_id ASC`);return respond(rows.map(mapped));}catch{return unavailable();}}
export async function countRegistrations(){const pool=db();if(!pool)return unavailable();try{const [rows]=await pool.query<(RowDataPacket & {is_delete:number;total:number})[]>('SELECT is_delete,COUNT(*) AS total FROM registrations WHERE is_delete IN (0,1) GROUP BY is_delete');return respond({total:rows.find(row=>row.is_delete===0)?.total??0,deleted:rows.find(row=>row.is_delete===1)?.total??0});}catch{return unavailable();}}
function strictDate(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))?s:null;}
function dateInterval(q:URLSearchParams):[string,string]|null{
 const raw=(q.get('dateRange')??'').toLowerCase().replace(/\s+/g,'');if(!raw)return null;
 const now=new Date(), start=new Date(now.getFullYear(),now.getMonth(),now.getDate());let from:Date|null=null,to:Date=now;
 if(raw==='today')from=start;
 else if(raw==='yesterday'){from=new Date(start.getTime()-86400000);to=new Date(start.getTime()-1);}
 else if(raw==='last7days'||raw==='last30days'||/^\d{1,3}$/.test(raw)){const days=raw==='last7days'?7:raw==='last30days'?30:Number(raw);if(days>=1&&days<=366)from=new Date(start.getTime()-(days-1)*86400000);}
 else if(raw==='thismonth')from=new Date(now.getFullYear(),now.getMonth(),1);
 else if(raw==='lastmonth'){from=new Date(now.getFullYear(),now.getMonth()-1,1);to=new Date(new Date(now.getFullYear(),now.getMonth(),1).getTime()-1);}
 else if(raw==='customrange'){const first=strictDate(q.get('startDate')??''),last=strictDate(q.get('endDate')??'');if(first&&last){from=new Date(`${first}T00:00:00`);to=new Date(`${last}T23:59:59.999`);}}
 if(!from||!Number.isFinite(+from)||!Number.isFinite(+to))return null;
 const fmt=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')} ${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}:${String(date.getSeconds()).padStart(2,'0')}`;
 return [fmt(from),fmt(to)];
}
export async function registrationsServerSide(req:NextRequest){
 const pool=db();if(!pool)return unavailable();const q=req.nextUrl.searchParams;
 const page=Number(q.get('page')??'1'),limit=Number(q.get('limit')??'10');
 if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(limit)||limit<1||limit>100||!Number.isSafeInteger((page-1)*limit))return respond({message:'Invalid pagination.'},400);
 const allowable:Record<string,string>={id:'r.registration_id',category:'r.category',name:'r.name',designation:'r.designation',organization:'r.organization',email:'r.email',mobile:'r.mobile',state_name:'s.name',city_name:'c.name',created_at:'r.created_at',updated_at:'r.updated_at'};
 const requested=q.get('sortBy')??'id',order=allowable[requested]??'r.registration_id';const rawDirection=q.get('sort')??'DESC';const direction=rawDirection==='ASC'||rawDirection==='DESC'?rawDirection:'ASC';
 const deleted=q.get('getDeleted')==='true'?1:0,conditions=['r.is_delete=?'],args:(string|number)[]=[deleted];
 for(const [field,column] of [['state','r.state'],['city','r.city'],['registrationCategory','r.category']] as const){const value=q.get(field);if(value){conditions.push(`${column}=?`);args.push(value);}}
 const textFields:[string,string][]=[['registrationName','r.name'],['registrationEmail','r.email'],['registrationMobile','r.mobile']];
 for(const [key,column] of textFields){const value=q.get(key);if(value){if(value.length>255)return respond({message:'Invalid filter.'},400);conditions.push(`${column} LIKE ?`);args.push('%'+value+'%');}}
 const search=q.get('search')??'';if(search.length>255)return respond({message:'Invalid search.'},400);
 if(search){const expression=['r.category','r.name','r.organization','r.email','r.designation','s.name','c.name'];conditions.push('('+expression.map(column=>`${column} LIKE ?`).join(' OR ')+')');for(const _ of expression)args.push('%'+search+'%');}
 const interval=dateInterval(q);if(interval){conditions.push('r.created_at BETWEEN ? AND ?');args.push(...interval);}
 const where='WHERE '+conditions.join(' AND ');
 try{
  const [[filtered],[total],[rows]]=await Promise.all([
   pool.execute<CountRow[]>(`SELECT COUNT(*) AS total ${joins} ${where}`,args),
   pool.execute<CountRow[]>('SELECT COUNT(*) AS total FROM registrations WHERE is_delete=?',[deleted]),
   pool.query<RegistrationRow[]>(`SELECT ${select} ${joins} ${where} ORDER BY ${order} ${direction} LIMIT ? OFFSET ?`,[...args,limit,(page-1)*limit]),
  ]);
  return respond({data:rows.map(mapped),totalRecords:total[0]?.total??0,filteredRecords:filtered[0]?.total??0});
 }catch{return unavailable();}
}
export async function deleteRegistration(req:NextRequest,raw:string){
 const denied=gate(req);if(denied)return denied;const id=invalidId(raw);if(id===null)return respond({message:'Registration not found'},404);
 try{return await transaction(async conn=>{const [existing]=await conn.execute<RowDataPacket[]>('SELECT registration_id FROM registrations WHERE registration_id=? FOR UPDATE',[id]);if(!existing.length)return respond({message:'Registration not found'},404);await conn.execute('DELETE FROM registrations WHERE registration_id=?',[id]);return respond({message:'Registration deleted successfully'});});}catch{return unavailable();}
}
export async function deleteSelectedRegistrations(req:NextRequest){
 const denied=gate(req);if(denied)return denied;const data=await payload(req);const ids=data?.ids;
 if(!Array.isArray(ids)||ids.length===0||ids.length>500)return respond({message:'Please provide an array of IDs to update.'},400);
 const unique=[...new Set(ids.map(v=>invalidId(String(v))))];if(unique.includes(null))return respond({message:'Invalid registration ID'},400);
 try{return await transaction(async conn=>{const placeholders=unique.map(()=>'?').join(',');const [rows]=await conn.query<RowDataPacket[]>(`SELECT registration_id FROM registrations WHERE registration_id IN (${placeholders}) AND is_delete=0 FOR UPDATE`,unique);if(!rows.length)return respond({message:'No contacts found with the given IDs.'},404);await conn.query(`UPDATE registrations SET is_delete=1,updated_at=NOW() WHERE registration_id IN (${placeholders})`,unique);return respond({message:`${rows.length} contacts marked as deleted.`});});}catch{return unavailable();}
}
export async function registrationDeleteStatus(req:NextRequest,raw:string){
 const denied=gate(req);if(denied)return denied;const data=await payload(req),value=data?.is_delete;
 if(value!==0&&value!==1)return respond({message:'Invalid delete status. Use 1 (Active) or 0 (Deactive).'},400);
 const id=invalidId(raw);if(id===null)return respond({message:'Registrations not found'},404);
 try{return await transaction(async conn=>{const [rows]=await conn.execute<RowDataPacket[]>('SELECT * FROM registrations WHERE registration_id=? FOR UPDATE',[id]);if(!rows.length)return respond({message:'Registrations not found'},404);await conn.execute('UPDATE registrations SET is_delete=?,updated_at=NOW() WHERE registration_id=?',[value,id]);const [updated]=await conn.execute<RowDataPacket[]>('SELECT * FROM registrations WHERE registration_id=?',[id]);const r=updated[0];return respond({message:'Registrations is removed',contacts:{id:r.registration_id,uuid:r.uuid,category:r.category,name:r.name,designation:r.designation,organization:r.organization,email:r.email,mobile:r.mobile,state:r.state,city:r.city,is_delete:r.is_delete,created_at:isoMaybe(r.created_at),updated_at:isoMaybe(r.updated_at)}});});}catch{return unavailable();}
}
