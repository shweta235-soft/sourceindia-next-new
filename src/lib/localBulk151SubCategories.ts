/** BULK151 — Sub Categories, Part 1/2: first ten method/path registrations.
 * Original reference: legacy/sourceindia-express/controllers/subCategoryController.js.
 * Reads operate on the configured database; write mutations require a separate isolated QA database.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {randomUUID,timingSafeEqual} from 'node:crypto';
import {mkdir,unlink,writeFile} from 'node:fs/promises';
import {basename,isAbsolute,join,resolve} from 'node:path';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const unavailable=()=>json({error:'Local database unavailable'},503);
const missing=()=>json({message:'Sub Category not found'},404);
const pool=()=>localAccountDatabase();
const toId=(value:string)=>/^[1-9]\d{0,14}$/.test(value)&&Number.isSafeInteger(Number(value))?Number(value):null;
const toCategory=(value:string)=>/^\d{1,14}$/.test(value)&&Number.isSafeInteger(Number(value))?Number(value):null;
const baseFields='s.sub_category_id AS id,s.uuid,s.name,s.slug,s.category,s.file_id,s.status,s.is_delete,s.created_at,s.updated_at';
const from='FROM sub_categories s';
const withCategory=`${from} LEFT JOIN categories c ON c.category_id=s.category`;
const withImages=`${withCategory} LEFT JOIN upload_images img ON img.upload_image_id=s.file_id`;
interface SubRow extends RowDataPacket {id:number;uuid:string;name:string;slug:string|null;category:number;file_id:number|null;status:number;is_delete:number;created_at:Date|string|null;updated_at:Date|string|null;category_name?:string|null;file_name?:string|null}
interface CountRow extends RowDataPacket {total:number}
function normalize(row:SubRow){return row;}
function percent(text:string){return text.replace(/[\\%_]/g,'\\$&');}
function filterClauses(q:URLSearchParams,defaultDeleted:boolean){
 const where:string[]=[],args:(number|string)[]=[];
 if(defaultDeleted){where.push('s.is_delete=?');args.push(q.get('getDeleted')==='true'?1:0);}
 else if(q.has('is_delete')){const n=q.get('is_delete');if(!['0','1'].includes(n??''))return null;where.push('s.is_delete=?');args.push(Number(n));}
 if(q.get('excludeSellerSubCategories')==='true')where.push('s.sub_category_id NOT IN (SELECT DISTINCT subcategory_id FROM seller_categories WHERE subcategory_id IS NOT NULL)');
 if(q.get('excludeProductSubCategories')==='true')where.push('s.sub_category_id NOT IN (SELECT DISTINCT sub_category FROM products WHERE sub_category IS NOT NULL)');
 return {where,args};
}

export async function listSubCategories(req:NextRequest){
 const db=pool();if(!db)return unavailable();const filters=filterClauses(req.nextUrl.searchParams,false);if(!filters)return json({message:'Invalid is_delete filter'},400);
 const where=filters.where.length?'WHERE '+filters.where.join(' AND '):'';
 try{
  const [rows]=await db.execute<(SubRow&{category_name:string|null})[]>(`SELECT ${baseFields},c.name AS category_name ${withCategory} ${where} ORDER BY s.sub_category_id ASC`,filters.args);
  return json(rows.map(row=>{const r=normalize(row);return {...r,getStatus:Number(r.status)===1?'Active':'Inactive',category_name:r.category_name||null};}));
 }catch{return unavailable();}
}
export async function countSubCategories(){
 const db=pool();if(!db)return unavailable();
 try{const [rows]=await db.query<CountRow[]>('SELECT COUNT(*) AS total FROM sub_categories WHERE is_delete=0');return json({total:rows[0]?.total??0});}catch{return unavailable();}
}
export async function getSubCategory(raw:string){
 const item=toId(raw);if(item===null)return missing();const db=pool();if(!db)return unavailable();
 try{const [rows]=await db.execute<(SubRow&{file_name:string|null})[]>(`SELECT ${baseFields},img.file AS file_name ${from} LEFT JOIN upload_images img ON img.upload_image_id=s.file_id WHERE s.sub_category_id=? LIMIT 1`,[item]);
  if(!rows.length)return missing();const {file_name,...data}=rows[0];return json({...data,UploadImage:file_name?{file:file_name}:null,file_name:file_name??null});
 }catch{return unavailable();}
}
export async function byCategory(raw:string,all:boolean){
 const category=toCategory(raw);if(category===null)return json([]);const db=pool();if(!db)return unavailable();
 const extra=all?'':'AND s.status=1 AND s.is_delete=0';
 try{const [rows]=await db.execute<SubRow[]>(`SELECT ${baseFields} ${from} WHERE s.category=? ${extra} ORDER BY s.sub_category_id ASC`,[category]);return json(rows);}catch{return unavailable();}
}
export async function productSubCategoryGraph(){
 const db=pool();if(!db)return unavailable();
 try{
  const [[subs],[counts]]=await Promise.all([
   db.query<(RowDataPacket&{id:number;name:string})[]>('SELECT sub_category_id AS id,name FROM sub_categories WHERE is_delete=0 AND status=1 ORDER BY sub_category_id ASC'),
   db.query<(RowDataPacket&{id:number;approved:number;unapproved:number})[]>(`SELECT sub_category AS id,SUM(CASE WHEN is_approve=1 THEN 1 ELSE 0 END) AS approved,SUM(CASE WHEN is_approve=0 THEN 1 ELSE 0 END) AS unapproved FROM products WHERE is_delete=0 AND sub_category IS NOT NULL AND is_approve IN (0,1) GROUP BY sub_category`),
  ]);
  if(!subs.length)return json({labels:[],datasets:[]});
  const map=new Map(counts.map(r=>[Number(r.id),r]));
  return json({labels:subs.map(r=>r.name),datasets:[{label:'Approved',data:subs.map(r=>Number(map.get(Number(r.id))?.approved??0)),backgroundColor:'#4CAF50'},{label:'Unapproved',data:subs.map(r=>Number(map.get(Number(r.id))?.unapproved??0)),backgroundColor:'#FF5722'}]});
 }catch{return unavailable();}
}
export async function sellerSubCategoryGraph(){
 const db=pool();if(!db)return unavailable();
 try{
  const [[subs],[counts]]=await Promise.all([
   db.query<(RowDataPacket&{id:number;name:string})[]>('SELECT sub_category_id AS id,name FROM sub_categories WHERE is_delete=0 AND status=1 ORDER BY sub_category_id ASC'),
   db.query<(RowDataPacket&{id:number;cnt:number})[]>('SELECT subcategory_id AS id,COUNT(DISTINCT user_id) AS cnt FROM seller_categories WHERE subcategory_id IS NOT NULL GROUP BY subcategory_id'),
  ]);
  const map=new Map(counts.map(r=>[Number(r.id),Number(r.cnt)]));
  return json({labels:subs.map(r=>r.name),datasets:[{label:'Sellers',data:subs.map(r=>map.get(Number(r.id))??0),backgroundColor:'#6610f2'}]});
 }catch{return unavailable();}
}
function dateBounds(q:URLSearchParams){
 const raw=(q.get('dateRange')??'').toLowerCase().replace(/\s+/g,'');if(!raw)return null;
 const now=new Date(),today=new Date(now);today.setHours(0,0,0,0);
 let from:Date|null=null,to:Date=now;
 if(raw==='today')from=today;
 else if(raw==='yesterday'){from=new Date(today.getTime()-86_400_000);to=new Date(today.getTime()-1);}
 else if(raw==='last7days'||raw==='last30days'||/^\d{1,3}$/.test(raw)){const n=raw==='last7days'?7:raw==='last30days'?30:Number(raw);if(n>=1&&n<=366)from=new Date(today.getTime()-(n-1)*86_400_000);}
 else if(raw==='thismonth')from=new Date(now.getFullYear(),now.getMonth(),1);
 else if(raw==='lastmonth'){from=new Date(now.getFullYear(),now.getMonth()-1,1);to=new Date(new Date(now.getFullYear(),now.getMonth(),1).getTime()-1);}
 else if(raw==='customrange'){
  const start=q.get('startDate')??'',end=q.get('endDate')??'';
  if(/^\d{4}-\d{2}-\d{2}$/.test(start)&&/^\d{4}-\d{2}-\d{2}$/.test(end)){from=new Date(start+'T00:00:00');to=new Date(end+'T23:59:59.999');}
 }
 if(!from||Number.isNaN(+from)||Number.isNaN(+to)||from>to)return null;
 const fmt=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
 return [fmt(from),fmt(to)] as const;
}
export async function serverSideSubCategories(req:NextRequest){
 const db=pool();if(!db)return unavailable();const q=req.nextUrl.searchParams;
 const page=Number(q.get('page')??1),limit=Number(q.get('limit')??10),search=q.get('search')??'';
 if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(limit)||limit<1||limit>100||!Number.isSafeInteger((page-1)*limit)||search.length>255)return json({message:'Invalid pagination or search'},400);
 const base=filterClauses(q,true);if(!base)return json({message:'Invalid filter'},400);
 const initial=base.where.length?'WHERE '+base.where.join(' AND '):'';
 const where=[...base.where],args=[...base.args];
 if(search){where.push('(s.name LIKE ? OR c.name LIKE ?)');args.push('%'+percent(search)+'%','%'+percent(search)+'%');}
 const range=dateBounds(q);if(range){where.push('s.created_at BETWEEN ? AND ?');args.push(...range);}
 const filteredWhere=where.length?'WHERE '+where.join(' AND '):'';
 const sorts:Record<string,string>={id:'s.sub_category_id',name:'s.name',created_at:'s.created_at',updated_at:'s.updated_at',category_name:'c.name'};
 const key=q.get('sortBy')??'id',order=sorts[key]??'s.sub_category_id';
 const sort=q.get('sort')??'DESC',direction=sort==='DESC'||sort==='ASC'?sort:'ASC';
 try{
  const [[total],[filtered],[rows]]=await Promise.all([
   db.execute<CountRow[]>(`SELECT COUNT(*) AS total ${from} ${initial}`,base.args),
   db.execute<CountRow[]>(`SELECT COUNT(*) AS total ${withCategory} ${filteredWhere}`,args),
   db.execute<(SubRow&{category_name:string|null;file_name:string|null})[]>(`SELECT s.sub_category_id AS id,s.name,s.file_id,img.file AS file_name,s.category,c.name AS category_name,s.status,s.is_delete,s.created_at,s.updated_at ${withImages} ${filteredWhere} ORDER BY ${order} ${direction} LIMIT ? OFFSET ?`,[...args,limit,(page-1)*limit]),
  ]);
  return json({data:rows,totalRecords:total[0]?.total??0,filteredRecords:filtered[0]?.total??0});
 }catch{return unavailable();}
}

const MAX_IMAGE=2*1024*1024,MAX_FORM=3*1024*1024;
const prefix='upload/sub_category/';
const allowed:Record<string,string>={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp'};
function imageExt(name:string,mime:string,bytes:Uint8Array){
 const extension=name.split('.').pop()?.toLowerCase()??'';
 if(!Object.hasOwn(allowed,extension)||allowed[extension]!==mime.toLowerCase()||bytes.length<12||bytes.length>MAX_IMAGE)return null;
 const png=[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
 const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 const gif=['GIF87a','GIF89a'].includes(String.fromCharCode(...bytes.subarray(0,6)));
 const webp=String.fromCharCode(...bytes.subarray(0,4))==='RIFF'&&String.fromCharCode(...bytes.subarray(8,12))==='WEBP';
 return (extension==='png'?png:extension==='jpg'||extension==='jpeg'?jpeg:extension==='gif'?gif:webp)?extension:null;
}
export function qaRoot(env:NodeJS.ProcessEnv=process.env){
 const source=env.SOURCEINDIA_SUBCATEGORIES_QA_STORAGE_ROOT;
 if(!source||!isAbsolute(source))return null;
 const path=resolve(source),project=process.cwd();
 if(!/(^|[\\/])(qa|test|sandbox)([\\/]|$)/i.test(path)||path===project||path===join(project,'public')||path===join(project,'upload'))return null;
 return path;
}
export function subCategoriesQaGate(req:NextRequest,env:NodeJS.ProcessEnv=process.env):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 if(env.NODE_ENV==='production'||env.SOURCEINDIA_SUBCATEGORIES_QA_WRITES_ENABLED!=='1')return json({message:'Sub category writes disabled.'},403);
 const name=env.DB_NAME??'',host=(env.DB_HOST??'').toLowerCase();
 if(!name||name!==env.SOURCEINDIA_SUBCATEGORIES_QA_DB_NAME||!/(qa|test|sandbox)/i.test(name)||!['localhost','127.0.0.1','::1'].includes(host)||!qaRoot(env))return json({message:'Isolated QA database and image storage required.'},403);
 const secret=env.SOURCEINDIA_SUBCATEGORIES_QA_TOKEN??'',auth=req.headers.get('authorization')??'',token=auth.startsWith('Bearer ')?auth.slice(7):'';
 if(secret.length<32||Buffer.byteLength(token)!==Buffer.byteLength(secret)||!timingSafeEqual(Buffer.from(secret),Buffer.from(token)))return json({message:'QA authorization required.'},401);
 const origin=req.headers.get('origin');if(origin){try{if(new URL(origin).origin!==new URL(req.url).origin)return json({message:'Origin denied.'},403);}catch{return json({message:'Origin denied.'},403);}}
 return null;
}
async function formData(req:NextRequest){
 const length=Number(req.headers.get('content-length')??0);if(!Number.isSafeInteger(length)||length>MAX_FORM)return {error:json({message:'Multipart request too large'},413)} as const;
 if(!(req.headers.get('content-type')??'').toLowerCase().startsWith('multipart/form-data'))return {error:json({message:'Expected multipart form-data'},415)} as const;
 try{
  const form=await req.formData();for(const key of form.keys())if(!['name','category','status','file'].includes(key)||form.getAll(key).length>1)return {error:json({message:'Invalid form fields'},400)} as const;
  const name=form.get('name'),category=form.get('category'),status=form.get('status'),file=form.get('file');
  if(typeof name!=='string'||!name.trim()||name.length>255||typeof category!=='string'||toCategory(category)===null||typeof status!=='string'||!['0','1'].includes(status))return {error:json({message:'Invalid Sub Category fields'},400)} as const;
  if(!(file instanceof File)||file.size<12||file.size>MAX_IMAGE)return {error:json({message:'A valid image under 2MB is required'},400)} as const;
  const bytes=new Uint8Array(await file.arrayBuffer());const ext=imageExt(file.name,file.type,bytes);
  if(!ext)return {error:json({message:'Invalid image format or signature'},400)} as const;
  return {data:{name:name.trim(),category:Number(category),status:Number(status),bytes,ext}} as const;
 }catch{return {error:json({message:'Invalid multipart form'},400)} as const;}
}
async function transaction<T>(fn:(connection:PoolConnection)=>Promise<T>){
 const db=pool();if(!db)throw Error('NO_DB');const c=await db.getConnection();
 try{await c.beginTransaction();const result=await fn(c);await c.commit();return result;}catch(e){await c.rollback().catch(()=>{});throw e;}finally{c.release();}
}
async function checkConflict(c:PoolConnection,name:string){
 const tables=[['categories','Category'],['sub_categories','Sub Category'],['item_category','Item Category'],['item_subcategory','Item Sub Category']] as const;
 for(const [table,label] of tables){
  const [rows]=await c.execute<RowDataPacket[]>(`SELECT name FROM ${table} WHERE is_delete=0 AND LOWER(TRIM(name))=LOWER(TRIM(?)) LIMIT 1`,[name]);
  if(rows.length)return label;
 }
 return null;
}
async function logConflict(name:string,conflict:string){
 try{await transaction(async c=>{await c.execute('INSERT INTO category_conflict_logs (uuid,source_module,conflict_module,conflict_flow,conflict_name,created_at,updated_at) VALUES (?,?,?,?,?,NOW(),NOW())',[randomUUID(),'Sub Category',conflict,'Category | Sub Category | Item Category | Item Sub Category',name]);});}catch{/* match legacy nonfatal log behavior */}
}
export async function createSubCategory(req:NextRequest){
 const denied=subCategoriesQaGate(req);if(denied)return denied;
 const parsed=await formData(req);if('error' in parsed)return parsed.error;
 const data=parsed.data;const db=pool();if(!db)return unavailable();const root=qaRoot();if(!root)return json({message:'Isolated QA storage required.'},403);
 // Original Express rejects duplicates across all four taxonomy levels.
 let collision:string|null=null;
 try{const connection=await db.getConnection();try{collision=await checkConflict(connection,data.name);}finally{connection.release();}}catch{return unavailable();}
 if(collision){await logConflict(data.name,collision);return json({error:'Sub Category name already exists. Please check logs.'},400);}
 const imageUuid=randomUUID();
 const folder=join(root,'sub_category');const filename=`${imageUuid}.${data.ext}`,absolute=join(folder,filename),path=prefix+filename;
 let created=false;
 try{
  await mkdir(folder,{recursive:true});await writeFile(absolute,data.bytes,{flag:'wx',mode:0o600});created=true;
  const saved=await transaction(async c=>{
   // Duplicate guard inside transaction as well; DB unique index remains final protection.
   if(await checkConflict(c,data.name))throw Error('DUPLICATE_NAME');
   const [image]=await c.execute<ResultSetHeader>('INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (?,?,NOW(),NOW())',[imageUuid,path]);
   const slug=data.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g,'').trim().replace(/\s+/g,'-').replace(/-+/g,'-');
   const [insert]=await c.execute<ResultSetHeader>('INSERT INTO sub_categories (uuid,name,slug,category,file_id,status,is_delete,created_at,updated_at) VALUES (?,?,?,?,?,?,0,NOW(),NOW())',[randomUUID(),data.name,slug,data.category,image.insertId,data.status]);
   const [rows]=await c.execute<SubRow[]>(`SELECT ${baseFields} ${from} WHERE s.sub_category_id=? LIMIT 1`,[insert.insertId]);return rows[0]??null;
  });
  return json({message:'Sub Category created',subCategories:saved},201);
 }catch(e){if(created)await unlink(absolute).catch(()=>{});if(e instanceof Error&&e.message==='DUPLICATE_NAME'){await logConflict(data.name,'Sub Category');return json({error:'Sub Category name already exists. Please check logs.'},400);}return unavailable();}
}
export async function deleteSelectedSubCategories(req:NextRequest){
 const denied=subCategoriesQaGate(req);if(denied)return denied;
 if(Number(req.headers.get('content-length')??0)>16_384)return json({message:'Invalid request body'},400);
 const type=(req.headers.get('content-type')??'').toLowerCase();let input:unknown;
 try{if(type.startsWith('application/json'))input=await req.json();else if(type.startsWith('application/x-www-form-urlencoded')){const params=new URLSearchParams(await req.text());input={ids:params.getAll('ids[]').length?params.getAll('ids[]'):params.getAll('ids')};}else return json({message:'Invalid request body'},400);}catch{return json({message:'Invalid request body'},400);}
 const raw=input&&typeof input==='object'&&'ids' in input?(input as {ids:unknown}).ids:null;
 if(!Array.isArray(raw)||raw.length===0||raw.length>500)return json({message:'Please provide an array of IDs to update.'},400);
 const ids=[...new Set(raw.map(value=>toId(String(value))))];if(ids.some(value=>value===null))return json({message:'Invalid Sub Category IDs'},400);
 const values=ids as number[];
 try{return await transaction(async c=>{
  const marks=values.map(()=>'?').join(',');const [found]=await c.execute<RowDataPacket[]>(`SELECT sub_category_id FROM sub_categories WHERE sub_category_id IN (${marks}) AND is_delete=0 FOR UPDATE`,values);
  if(!found.length)return json({message:'No sub categories found with the given IDs.'},404);
  await c.execute(`UPDATE sub_categories SET is_delete=1 WHERE sub_category_id IN (${marks})`,values);
  return json({message:`${found.length} sub categories marked as deleted.`});
 });}catch{return unavailable();}
}
