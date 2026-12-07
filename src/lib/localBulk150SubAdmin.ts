/** BULK150: Original 9 Sub Admin method/path contracts as native Next.js handlers.
 * Original: legacy/sourceindia-express/routes/subAdminRoutes.js and controllers/subAdminController.js.
 * Security difference from legacy: private GET requires a signed admin session or isolated-QA read token,
 * and password/remember_token credentials are NEVER returned. Anonymous GET parity is intentionally not offered.
 * Writes are compiled but disabled outside explicit isolated QA; authorized write parity is deferred.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {RowDataPacket,ResultSetHeader,PoolConnection} from 'mysql2/promise';
import {randomUUID,timingSafeEqual} from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import {authorizedAdminFaq} from '@/lib/localAdminFaqAuth';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const send=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Authorization'}});
const noDb=()=>send({message:'Local database unavailable.'},503);
const idOf=(text:string)=>/^[1-9]\d{0,9}$/.test(text)&&Number(text)<=2147483647?Number(text):null;
const qaDb=(env:NodeJS.ProcessEnv)=>{
 const host=(env.DB_HOST??'').toLowerCase(),name=env.DB_NAME??'';
 return env.NODE_ENV!=='production'&&name!==''&&name===env.SOURCEINDIA_SUBADMIN_QA_DB_NAME&&/(qa|test|sandbox)/i.test(name)&&['localhost','127.0.0.1','::1'].includes(host);
};
function qaToken(req:NextRequest,env:NodeJS.ProcessEnv=process.env){
 const secret=env.SOURCEINDIA_SUBADMIN_QA_TOKEN??'';
 const h=req.headers.get('authorization')??'',provided=h.startsWith('Bearer ')?h.slice(7):'';
 if(secret.length<32||Buffer.byteLength(secret)!==Buffer.byteLength(provided))return false;
 return timingSafeEqual(Buffer.from(secret),Buffer.from(provided));
}
function originAllowed(req:NextRequest){
 const origin=req.headers.get('origin');
 if(req.headers.get('sec-fetch-site')==='cross-site')return false;
 if(!origin)return true; // token-authenticated CLI QA calls do not necessarily carry Origin
 try{return new URL(origin).origin===new URL(req.url).origin;}catch{return false;}
}
export function subAdminReadGate(req:NextRequest,env:NodeJS.ProcessEnv=process.env):Response|null{
 if(authorizedAdminFaq(req))return null;
 if(qaDb(env)&&env.SOURCEINDIA_SUBADMIN_QA_READS_ENABLED==='1'&&qaToken(req,env)&&originAllowed(req))return null;
 return send({message:'Admin authentication required.'},401);
}
export function subAdminWriteGate(req:NextRequest,env:NodeJS.ProcessEnv=process.env):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 if(!qaDb(env)||env.SOURCEINDIA_SUBADMIN_QA_WRITES_ENABLED!=='1')return send({message:'Sub Admin writes disabled outside isolated QA.'},403);
 if(!originAllowed(req))return send({message:'Origin denied.'},403);
 if(!qaToken(req,env))return send({message:'QA authorization required.'},401);
 return null;
}

/* Only explicitly whitelisted fields can leave the API. Password hashes, tokens and reset state are NEVER selected. */
const fields=`a.admin_id AS id,a.uuid,a.name,a.email,
 a.email_verified_at,a.postcode,a.role,a.mobile,a.address,a.state,a.country,
 a.is_seller,a.about,a.status,a.ticket_category,
 CASE WHEN a.created_at IS NULL THEN NULL ELSE CONCAT(LEFT(DATE_FORMAT(a.created_at,'%Y-%m-%dT%H:%i:%s.%f'),23),'Z') END AS created_at,
 CASE WHEN a.updated_at IS NULL THEN NULL ELSE CONCAT(LEFT(DATE_FORMAT(a.updated_at,'%Y-%m-%dT%H:%i:%s.%f'),23),'Z') END AS updated_at`;
const gridFields=`a.admin_id AS id,a.name,a.email,a.mobile,a.role,r.name AS role_name,a.status,
 CASE WHEN a.created_at IS NULL THEN NULL ELSE CONCAT(LEFT(DATE_FORMAT(a.created_at,'%Y-%m-%dT%H:%i:%s.%f'),23),'Z') END AS created_at,
 CASE WHEN a.updated_at IS NULL THEN NULL ELSE CONCAT(LEFT(DATE_FORMAT(a.updated_at,'%Y-%m-%dT%H:%i:%s.%f'),23),'Z') END AS updated_at`;
interface AdminRow extends RowDataPacket {id:number;status:number}
const db=()=>localAccountDatabase();
const fail=()=>send({error:'Sub Admin operation unavailable.'},503);
const missing=()=>send({message:'Sub Admin not found'},404);
const rowPublic=(row:AdminRow)=>({...row,getStatus:Number(row.status)===1?'Active':'Inactive'});
async function byId(c:{execute:PoolConnection['execute']},id:number){
 const [rows]=await c.execute<AdminRow[]>(`SELECT ${fields} FROM admins a WHERE a.admin_id=? LIMIT 1`,[id]);
 return rows[0]??null;
}
async function transaction<T>(fn:(c:PoolConnection)=>Promise<T>):Promise<T>{
 const pool=db();if(!pool)throw Error('NO_DB');const c=await pool.getConnection();
 try{
  const [identity]=await c.query<RowDataPacket[]>('SELECT DATABASE() AS name');
  if(identity[0]?.name!==(productionWritesEnabled()?process.env.DB_NAME:process.env.SOURCEINDIA_SUBADMIN_QA_DB_NAME))throw Error('QA_DATABASE_MISMATCH');
  await c.beginTransaction();
  try{const result=await fn(c);await c.commit();return result;}
  catch(e){await c.rollback();throw e;}
 }finally{c.release();}
}

export async function listSubAdmin(req:NextRequest){
 const gate=subAdminReadGate(req);if(gate)return gate;const pool=db();if(!pool)return noDb();
 try{const [rows]=await pool.query<AdminRow[]>(`SELECT ${fields} FROM admins a ORDER BY a.admin_id ASC`);return send(rows.map(rowPublic));}
 catch{return fail();}
}
export async function subAdminCounts(req:NextRequest){
 const gate=subAdminReadGate(req);if(gate)return gate;const pool=db();if(!pool)return noDb();
 try{const [[a],[r]]=await Promise.all([
  pool.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM admins'),
  pool.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM roles')
 ]);return send({admin:Number(a[0]?.total??0),roles:Number(r[0]?.total??0)});}
 catch{return fail();}
}
export async function subAdminDetail(req:NextRequest,raw:string){
 const gate=subAdminReadGate(req);if(gate)return gate;const id=idOf(raw);if(id===null)return missing();const pool=db();if(!pool)return noDb();
 try{const row=await byId(pool,id);return row?send(row):missing();}
 catch{return fail();}
}
export async function subAdminGrid(req:NextRequest){
 const gate=subAdminReadGate(req);if(gate)return gate;const pool=db();if(!pool)return noDb();
 const q=req.nextUrl.searchParams;
 const page=Number(q.get('page')??'1'),limit=Number(q.get('limit')??'10'),search=q.get('search')??'';
 if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(limit)||limit<1||limit>200||
    (page-1)*limit>2147483647||search.length>200||/[\x00-\x1f]/.test(search))return send({message:'Invalid pagination or search.'},400);
 const sorts:Record<string,string>={id:'a.admin_id',name:'a.name',email:'a.email',mobile:'a.mobile',created_at:'a.created_at',updated_at:'a.updated_at',role_name:'r.name'};
 const sortBy=q.get('sortBy')??'id';const order=sorts[sortBy]??'a.admin_id';
 const dir=q.get('sort')==='ASC'?'ASC':q.get('sort')==='DESC'?'DESC':'ASC';
 const where=search?' WHERE a.name LIKE ? OR r.name LIKE ?':'';
 const args=search?['%'+search+'%','%'+search+'%']:[];
 try{
  const [[total],[filtered],[rows]]=await Promise.all([
   pool.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM admins'),
   pool.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM admins a LEFT JOIN roles r ON r.role_id=a.role${where}`,args),
   pool.query<RowDataPacket[]>(`SELECT ${gridFields} FROM admins a LEFT JOIN roles r ON r.role_id=a.role${where} ORDER BY ${order} ${dir} LIMIT ? OFFSET ?`,[...args,limit,(page-1)*limit])
  ]);
  return send({data:rows,totalRecords:Number(total[0]?.total??0),filteredRecords:Number(filtered[0]?.total??0)});
 }catch{return fail();}
}

type Dict=Record<string,unknown>;
async function body(req:NextRequest){
 const len=req.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>32768))return null;
 const typ=req.headers.get('content-type')??'';
 try{
  if(/^application\/json(?:;|$)/i.test(typ)){const text=await req.text();if(text.length>32768)return null;const x:unknown=JSON.parse(text);return x&&typeof x==='object'&&!Array.isArray(x)?x as Dict:null;}
  if(/^application\/x-www-form-urlencoded(?:;|$)/i.test(typ)){
   const text=await req.text();if(text.length>32768)return null;const x:Dict={};
   for(const [key,value] of new URLSearchParams(text)){if(Object.hasOwn(x,key))return null;x[key]=value;}
   return x;
  }
 }catch{return null;}return null;
}
function field(x:unknown,max=255){return typeof x==='string'&&x.trim().length>0&&x.length<=max&&!/[\x00-\x1f]/.test(x)?x.trim():null;}
function integer(x:unknown,min=0){const value=typeof x==='string'&&/^\d+$/.test(x)?Number(x):x;return typeof value==='number'&&Number.isSafeInteger(value)&&value>=min&&value<=2147483647?value:null;}
function emailField(x:unknown){const s=field(x,254);return s&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:null;}
function common(x:Dict){
 const name=field(x.name),email=emailField(x.email),mobile=field(x.mobile,30),role=integer(x.role,1),status=integer(x.status);
 if(!name||!email||!mobile||role===null||(status!==0&&status!==1))return null;
 return {name,email,mobile,role,status};
}
function dbError(e:unknown){
 const error=e as {code?:string};
 return error?.code==='ER_DUP_ENTRY'?send({error:'Email already exists.'},409):fail();
}
export async function createSubAdmin(req:NextRequest){
 const gate=subAdminWriteGate(req);if(gate)return gate;
 const data=await body(req);if(!data)return send({message:'Invalid request body.'},400);
 const input=common(data),password=field(data.password,128);
 if(!input||!password||password.length<8)return send({message:'Invalid Sub Admin fields.'},400);
 const postcode=integer(data.postcode??0),state=integer(data.state??0),seller=integer(data.is_seller??0);
 const country=data.country===undefined?'':typeof data.country==='string'&&data.country.length<=255?data.country:null;
 const address=data.address===undefined?'':typeof data.address==='string'&&data.address.length<=255?data.address:null;
 const about=data.about===undefined?'':typeof data.about==='string'&&data.about.length<=10000?data.about:null;
 if(postcode===null||state===null||seller===null||country===null||address===null||about===null)return send({message:'Invalid Sub Admin fields.'},400);
 try{
  const hash=await bcrypt.hash(password,10);
  await transaction(async c=>{
   await c.execute<ResultSetHeader>(`INSERT INTO admins (uuid,name,email,password,mobile,role,status,postcode,address,state,country,is_seller,about,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,NOW(),NOW())`,[randomUUID(),input.name,input.email,hash,input.mobile,input.role,input.status,postcode,address,state,country,seller,about]);
  });
  return send({message:'Sub Admin created',subAdmin:{name:input.name,email:input.email,mobile:input.mobile,role:input.role,status:input.status}},201);
 }catch(e){return dbError(e);}
}
export async function updateSubAdmin(req:NextRequest,raw:string){
 const gate=subAdminWriteGate(req);if(gate)return gate;const id=idOf(raw);if(id===null)return missing();
 const data=await body(req);if(!data)return send({message:'Invalid request body.'},400);const input=common(data);
 if(!input)return send({message:'Invalid Sub Admin fields.'},400);
 const password=data.password===undefined||data.password===''?null:field(data.password,128);
 if(data.password!==undefined&&data.password!==''&&(!password||password.length<8))return send({message:'Invalid password.'},400);
 try{
  const hash=password?await bcrypt.hash(password,10):null;
  const result=await transaction(async c=>{
   const old=await byId(c,id);if(!old)return null;
   const columns=['name=?','email=?','mobile=?','role=?','status=?'];
   const args:(string|number)[]=[input.name,input.email,input.mobile,input.role,input.status];
   if(hash){columns.push('password=?');args.push(hash);}
   await c.execute(`UPDATE admins SET ${columns.join(',')},updated_at=NOW() WHERE admin_id=?`,[...args,id]);
   return byId(c,id);
  });
  return result?send({message:'Sub Admin updated',subAdmin:result}):missing();
 }catch(e){return dbError(e);}
}
export async function deleteSubAdmin(req:NextRequest,raw:string){
 const gate=subAdminWriteGate(req);if(gate)return gate;const id=idOf(raw);if(id===null)return missing();
 try{
  const removed=await transaction(async c=>{const [rows]=await c.execute<RowDataPacket[]>('SELECT admin_id FROM admins WHERE admin_id=? FOR UPDATE',[id]);if(!rows.length)return false;
   await c.execute('DELETE FROM admins WHERE admin_id=?',[id]);return true;});
  return removed?send({message:'Sub Admin deleted successfully'}):missing();
 }catch(e){return dbError(e);}
}
export async function deleteSelectedSubAdmin(req:NextRequest){
 const gate=subAdminWriteGate(req);if(gate)return gate;const data=await body(req),ids=data?.ids;
 if(!Array.isArray(ids)||ids.length<1||ids.length>100)return send({message:'Please provide an array of IDs to delete.'},400);
 const valid=ids.map(x=>idOf(String(x)));if(valid.some(x=>x===null))return send({message:'Invalid Sub Admin IDs.'},400);
 const unique=[...new Set(valid as number[])];
 try{
  const count=await transaction(async c=>{
   const marks=unique.map(()=>'?').join(',');
   const [rows]=await c.execute<RowDataPacket[]>(`SELECT admin_id FROM admins WHERE admin_id IN (${marks}) FOR UPDATE`,unique);
   if(!rows.length)return 0;
   await c.execute(`DELETE FROM admins WHERE admin_id IN (${marks})`,unique);
   return rows.length;
  });
  return count?send({message:`${count} sub admin deleted successfully.`}):send({message:'No sub admin found with the given IDs.'},404);
 }catch(e){return dbError(e);}
}
export async function updateSubAdminStatus(req:NextRequest,raw:string){
 const gate=subAdminWriteGate(req);if(gate)return gate;const id=idOf(raw);if(id===null)return missing();
 const data=await body(req),value=data?.status;
 if(value!==0&&value!==1)return send({message:'Invalid status. Use 1 (Active) or 0 (Deactive).'},400);
 try{
  const result=await transaction(async c=>{
   const old=await byId(c,id);if(!old)return null;
   await c.execute('UPDATE admins SET status=?,updated_at=NOW() WHERE admin_id=?',[value,id]);
   return byId(c,id);
  });
  return result?send({message:'Status updated',subAdmin:result}):missing();
 }catch(e){return dbError(e);}
}
