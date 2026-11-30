import 'server-only';
import type {NextRequest} from 'next/server';
import type {PoolConnection, ResultSetHeader, RowDataPacket} from 'mysql2/promise';
import {randomBytes} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {writeGate} from '@/lib/localBulk163Keywords';

// BULK164: GET /:id reads ItemSubCategory and legacy GET implicitly writes
// product_keywords. Never perform hidden writes on GET in the Next.js API.
const answer=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=(message:string,status=400)=>answer({message},status);
const id=(v:unknown):number|null=>{
  const s=String(v??'');
  return /^[1-9][0-9]{0,14}$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):null;
};
const state=(v:unknown):number|null=>v===0||v===1?v:null;
const dbPool=()=>localAccountDatabase();
async function read(sql:string,params:(number|string)[]=[]):Promise<RowDataPacket[]>{
 const db=dbPool();if(!db)throw new Error('DB_UNAVAILABLE');
 const [rows]=await db.execute<RowDataPacket[]>(sql,params);return rows;
}
const detailSql=`SELECT s.item_subcategory_id AS id, s.*,
 u.upload_image_id AS upload_id,u.file AS upload_filename,
 c.category_id AS cat_id,c.name AS cat_name,
 sc.sub_category_id AS subcat_id,sc.name AS subcat_name,
 ic.item_category_id AS itemcat_id,ic.name AS itemcat_name
 FROM item_subcategory s
 LEFT JOIN upload_images u ON u.upload_image_id=s.file_id
 LEFT JOIN categories c ON c.category_id=s.category_id
 LEFT JOIN sub_categories sc ON sc.sub_category_id=s.subcategory_id
 LEFT JOIN item_category ic ON ic.item_category_id=s.item_category_id
 WHERE s.item_subcategory_id=? LIMIT 1`;

export async function getKeywordDetail(rawId:string){
 const key=id(rawId);if(!key)return fail('Invalid item sub category id',400);
 try{
  const item=(await read(detailSql,[key]))[0];
  if(!item)return fail('Item Sub Category not found',404);
  const name=String(item.name??'').trim();
  let sync:Record<string,unknown>={action:'skipped',reason:'Empty item subcategory name'};
  if(name){
   const rows=await read('SELECT product_keyword_id AS id,name,status,is_main FROM product_keywords WHERE item_subcategory_id=? AND LOWER(name)=LOWER(?) ORDER BY product_keyword_id LIMIT 1',[key,name]);
   const k=rows[0];
   if(!k||Number(k.status)!==(Number(item.status)===0?0:1)||Number(k.is_main)!==1){
    return fail('Original Express GET would modify product_keywords to synchronize this Item Sub Category. Read-only Next.js GET cannot perform the write; QA sync parity remains pending.',501);
   }
   sync={action:'exists',keyword_id:k.id,keyword_name:k.name};
  }
  const {upload_id,upload_filename,cat_id,cat_name,subcat_id,subcat_name,itemcat_id,itemcat_name,...attributes}=item;
  return answer({...attributes,
   UploadImage:upload_id?{id:upload_id,file:upload_filename}:null,
   Categories:cat_id?{id:cat_id,name:cat_name}:null,
   SubCategories:subcat_id?{id:subcat_id,name:subcat_name}:null,
   ItemCategory:itemcat_id?{id:itemcat_id,name:itemcat_name}:null,
   file_name:upload_filename??null,keyword_sync:sync});
 }catch{return fail('Keyword detail unavailable',503);}
}

function selection(v:unknown):number[]|null{
 if(!Array.isArray(v)||v.length===0||v.length>40)return null;
 const keys=v.map(id);if(keys.some(x=>x===null))return null;
 return [...new Set(keys as number[])];
}
async function json(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!(req.headers.get('content-type')??'').toLowerCase().startsWith('application/json'))return null;
 if(Number(req.headers.get('content-length')??0)>131072)return null;
 try{const body:unknown=await req.json();return body&&typeof body==='object'&&!Array.isArray(body)?body as Record<string,unknown>:null;}catch{return null;}
}
const placeholders=(xs:number[])=>xs.map(()=>'?').join(',');

// This original POST is a database read, not a write. Query all three hierarchy
// filters and include product counts, matching the Express endpoint's purpose.
export async function selectedKeywordSubcategories(req:NextRequest){
 const body=await json(req);if(!body)return fail('JSON object required',400);
 const categories=selection(body.categories),subs=selection(body.subcategories),items=selection(body.itemCategories);
 if(!categories||!subs||!items)return answer({error:'categories[], subcategories[], and itemCategories[] arrays are required and cannot be empty.'},400);
 try{
  const [rows,counts]=await Promise.all([
   read(`SELECT s.item_subcategory_id AS id,s.*,
      c.category_id AS cat_id,c.name AS cat_name,
      sc.sub_category_id AS subcat_id,sc.name AS subcat_name,
      ic.item_category_id AS itemcat_id,ic.name AS itemcat_name
     FROM item_subcategory s
     LEFT JOIN categories c ON c.category_id=s.category_id
     LEFT JOIN sub_categories sc ON sc.sub_category_id=s.subcategory_id
     LEFT JOIN item_category ic ON ic.item_category_id=s.item_category_id
     WHERE s.category_id IN (${placeholders(categories)})
       AND s.subcategory_id IN (${placeholders(subs)})
       AND s.item_category_id IN (${placeholders(items)}) AND s.status=1
     ORDER BY s.item_subcategory_id ASC`,[...categories,...subs,...items]),
   read(`SELECT item_subcategory_id,COUNT(product_id) AS n FROM products
     WHERE is_delete=0 AND status=1
       AND category IN (${placeholders(categories)})
       AND sub_category IN (${placeholders(subs)})
       AND item_category_id IN (${placeholders(items)})
     GROUP BY item_subcategory_id`,[...categories,...subs,...items])
  ]);
  if(!rows.length)return fail('No item subcategories found for the given categories, subcategories, and item categories.',404);
  const countsMap=new Map(counts.map(x=>[Number(x.item_subcategory_id),Number(x.n)]));
  return answer(rows.map(r=>{const {cat_id,cat_name,subcat_id,subcat_name,itemcat_id,itemcat_name,...s}=r;return {...s,
    Categories:cat_id?{id:cat_id,name:cat_name}:null,
    SubCategories:subcat_id?{id:subcat_id,name:subcat_name}:null,
    ItemCategory:itemcat_id?{id:itemcat_id,name:itemcat_name}:null,
    getStatus:Number(s.status)===1?'Active':'Inactive',
    category_name:cat_name??null,subcategory_name:subcat_name??null,
    item_category_name:itemcat_name??null,product_count:countsMap.get(Number(s.id))??0};}));
 }catch{return fail('Selected item subcategories unavailable',503);}
}

// Real writes require existing BULK163 deny-by-default isolated QA gate.
// Also verify the selected database identity using the acquired connection.
async function connection(){const pool=dbPool();if(!pool)throw new Error('DB_UNAVAILABLE');return pool.getConnection();}
async function requireSameQaDb(c:PoolConnection){
 const [rows]=await c.execute<RowDataPacket[]>('SELECT DATABASE() AS db');
 const expected=process.env.SOURCEINDIA_KEYWORDS_QA_DB_NAME;
 if(!expected||rows[0]?.db!==expected)throw new Error('QA_DB_IDENTITY_MISMATCH');
}
async function lookup(c:PoolConnection,key:number,table:'product_keywords'|'item_subcategory'){
 const pk=table==='product_keywords'?'product_keyword_id':'item_subcategory_id';
 const [rows]=await c.execute<RowDataPacket[]>(`SELECT * FROM ${table} WHERE ${pk}=? FOR UPDATE`,[key]);return rows[0]??null;
}
async function duplicate(c:PoolConnection,name:string,exclude:number|null=null){
 const sql='SELECT product_keyword_id FROM product_keywords WHERE LOWER(name)=LOWER(?)'+(exclude===null?'':' AND product_keyword_id<>?')+' LIMIT 1 FOR UPDATE';
 const [rows]=await c.execute<RowDataPacket[]>(sql,exclude===null?[name]:[name,exclude]);return rows.length>0;
}
async function columnsHasCode(c:PoolConnection){
 const [rows]=await c.execute<RowDataPacket[]>('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?',['product_keywords','code']);return rows.length>0;
}
async function createdRow(c:PoolConnection,key:number){
 const [rows]=await c.execute<RowDataPacket[]>('SELECT product_keyword_id AS id,name,item_subcategory_id,status,is_main,created_at,updated_at FROM product_keywords WHERE product_keyword_id=?',[key]);return rows[0]??null;
}
const validName=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=190;
async function transaction(req:NextRequest,work:(c:PoolConnection,body:Record<string,unknown>)=>Promise<Response>){
 const denied=writeGate(req);if(denied)return denied;
 const body=await json(req);if(!body)return fail('Valid JSON body required',400);
 let c:PoolConnection;try{c=await connection();}catch{return fail('Local isolated QA database unavailable',503);}
 try{
  await c.beginTransaction();await requireSameQaDb(c);
  // Handlers rollback for any validation failure. Success handlers commit.
  return await work(c,body);
 }catch(e){try{await c.rollback();}catch{}return String(e).includes('QA_DB_IDENTITY_MISMATCH')?fail('QA database identity mismatch',403):fail('QA write unavailable',503);}
 finally{c.release();}
}
async function reject(c:PoolConnection,message:string,status=400){await c.rollback();return fail(message,status);}

export async function importKeywords(req:NextRequest){return transaction(req,async(c,body)=>{
 const parent=id(body.item_subcategory_id??body.parentItemSubCategoryId??body.listParentId);
 if(!parent)return reject(c,'item_subcategory_id is required for import.',400);
 const raw=Array.isArray(body.keywords)?body.keywords:Array.isArray(body.items)?body.items:[];
 if(raw.length>100)return reject(c,'Import limit is 100 rows',400);
 const errors:{row:number;name:string|null;reason:string}[]=[];
 const good:{row:number;name:string;normalized:string;status:number}[]=[];
 const seen=new Map<string,number>();
 for(let i=0;i<raw.length;i++){
  const v=raw[i];const obj=v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
  const source=obj.name??obj.Name??obj.keyword??obj.Keyword;
  const name=typeof source==='string'?source.trim():'';
  const statusNumber=Number(obj.status??obj.Status??1);
  if(!name||name.length>190){errors.push({row:i+1,name:name||null,reason:'Invalid row data. Name and item_subcategory_id are required.'});continue;}
  const norm=name.toLowerCase();
  if(seen.has(norm)){errors.push({row:i+1,name,reason:`Duplicate in import file (same as row ${seen.get(norm)}).`});continue;}
  seen.set(norm,i+1);good.push({row:i+1,name,normalized:norm,status:statusNumber===0?0:1});
 }
 if(!good.length)return reject(c,'No valid keywords found to import.',400);
 const parentRow=await lookup(c,parent,'item_subcategory');
 if(!parentRow)return reject(c,'Item Sub Category not found',404);
 const [existing]=await c.execute<RowDataPacket[]>(`SELECT name FROM product_keywords WHERE LOWER(name) IN (${good.map(()=>'?').join(',')}) FOR UPDATE`,good.map(x=>x.normalized));
 const names=new Set(existing.map(x=>String(x.name).trim().toLowerCase()));
 const allowed=good.filter(x=>{if(names.has(x.normalized)){errors.push({row:x.row,name:x.name,reason:'Keyword already exists.'});return false;}return true;});
 if(!allowed.length){await c.rollback();return answer({message:'No keywords were imported due to duplicate/invalid rows.',importedCount:0,duplicates:errors.filter(e=>e.reason==='Keyword already exists.').map(e=>e.name),errors},409);}
 const hasCode=await columnsHasCode(c);
 const rows:RowDataPacket[]=[];
 for(const entry of allowed){
  const code='PKW-'+Date.now().toString(36).toUpperCase()+'-'+randomBytes(6).toString('hex').toUpperCase();
  const sql=hasCode?'INSERT INTO product_keywords (name,item_subcategory_id,status,is_main,code,created_at,updated_at) VALUES (?,?,?,0,?,NOW(),NOW())':'INSERT INTO product_keywords (name,item_subcategory_id,status,is_main,created_at,updated_at) VALUES (?,?,?,0,NOW(),NOW())';
  const p:(number|string)[]=hasCode?[entry.name,parent,entry.status,code]:[entry.name,parent,entry.status];
  const [insert]=await c.execute<ResultSetHeader>(sql,p);
  const saved=await createdRow(c,insert.insertId);if(saved)rows.push(saved);
 }
 await c.commit();return answer({message:`${rows.length} keyword(s) imported successfully.${errors.length?` ${errors.length} row(s) skipped.`:''}`,
  importedCount:rows.length,skippedCount:errors.length,duplicates:errors.filter(e=>e.reason==='Keyword already exists.').map(e=>e.name),errors,itemSubCategories:rows},201);
});}

export async function updateKeyword(req:NextRequest,rawId:string){
 const key=id(rawId);if(!key)return fail('Invalid Keyword ID',400);
 return transaction(req,async(c,body)=>{
  if(!validName(body.name))return reject(c,'Name is required.',400);
  const status=body.status===undefined?undefined:state(body.status);
  if(body.status!==undefined&&status===null)return reject(c,'Invalid status. Use 1 or 0.',400);
  if(Object.keys(body).some(x=>!['name','status'].includes(x)))return reject(c,'Unexpected field.',400);
  const old=await lookup(c,key,'product_keywords');
  if(!old)return reject(c,'Keyword not found',404);
  if(Number(old.is_main)===1)return reject(c,'This keyword is managed by Item Sub Category and cannot be edited here.',403);
  const name=(body.name as string).trim();
  if(await duplicate(c,name,key))return reject(c,'Keyword name must be unique.',409);
  const nextStatus=status===undefined?Number(old.status):status;
  await c.execute<ResultSetHeader>('UPDATE product_keywords SET name=?,status=?,updated_at=NOW() WHERE product_keyword_id=?',[name,nextStatus,key]);
  const [rows]=await c.execute<RowDataPacket[]>('SELECT product_keyword_id AS id,name,status,is_main,updated_at FROM product_keywords WHERE product_keyword_id=?',[key]);
  await c.commit();return answer({message:'Keyword updated',keyword:rows[0]??null});
 });
}

export async function deleteKeyword(req:NextRequest,rawId:string){
 const denied=writeGate(req);if(denied)return denied;
 const key=id(rawId);if(!key)return fail('Invalid Keyword ID',400);
 let c:PoolConnection;try{c=await connection();}catch{return fail('Local isolated QA database unavailable',503);}
 try{
  await c.beginTransaction();await requireSameQaDb(c);
  const old=await lookup(c,key,'product_keywords');
  if(!old)return reject(c,'Keyword not found',404);
  if(Number(old.is_main)===1)return reject(c,'This keyword is managed by Item Sub Category and cannot be deleted here.',403);
  const [count]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM products WHERE keyword_id=? OR item_subcategory_id=?',[key,Number(old.item_subcategory_id)]);
  const used=Number(count[0]?.n??0);
  if(used)return reject(c,`Product Keyword cannot be deleted because it is used in ${used} product(s).`,409);
  await c.execute<ResultSetHeader>('DELETE FROM product_keywords WHERE product_keyword_id=? AND is_main<>1',[key]);
  await c.commit();return answer({message:'Keyword deleted successfully'});
 }catch(e){try{await c.rollback();}catch{}return String(e).includes('QA_DB_IDENTITY_MISMATCH')?fail('QA database identity mismatch',403):fail('QA write unavailable',503);}finally{c.release();}
}

// Legacy route /keywords/:id/status intentionally targets item_subcategory,
// NOT product_keywords. Preserve this odd original contract exactly.
export async function updateSubcategoryStatus(req:NextRequest,rawId:string){
 const key=id(rawId);if(!key)return fail('Invalid Item Sub Category ID',400);
 return transaction(req,async(c,body)=>{
  const status=state(body.status);
  if(status===null)return reject(c,'Invalid status. Use 1 (Active) or 0 (Deactive).',400);
  const old=await lookup(c,key,'item_subcategory');
  if(!old)return reject(c,'Item Sub Category not found',404);
  await c.execute<ResultSetHeader>('UPDATE item_subcategory SET status=?,updated_at=NOW() WHERE item_subcategory_id=?',[status,key]);
  const [rows]=await c.execute<RowDataPacket[]>('SELECT item_subcategory_id AS id,item_subcategory.* FROM item_subcategory WHERE item_subcategory_id=?',[key]);
  await c.commit();return answer({message:'Status updated',itemSubCategory:rows[0]??null});
 });
}
