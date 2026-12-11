import {isolatedUploadsEnabled} from '@/lib/isolatedUploadGate';
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import type {NextRequest} from 'next/server';
import type {RowDataPacket, ResultSetHeader, PoolConnection} from 'mysql2/promise';
import {timingSafeEqual} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const respond=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const issue=(message='Items unavailable.',status=503)=>respond({message},status);
const integer=(v:unknown)=>typeof v==='string'&&/^[1-9]\d{0,14}$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;
const bool=(s:string|null)=>s==='true';
const rowSelect=`i.item_id AS id,i.uuid,i.name,i.slug,i.file_id,i.category_id,i.subcategory_id,i.item_category_id,i.item_sub_category_id,i.status,i.is_delete,i.created_at,i.updated_at`;
const joins=` LEFT JOIN categories c ON c.category_id=i.category_id LEFT JOIN sub_categories sc ON sc.sub_category_id=i.subcategory_id LEFT JOIN item_category ic ON ic.item_category_id=i.item_category_id LEFT JOIN item_subcategory isc ON isc.item_subcategory_id=i.item_sub_category_id`;
const names=`c.name AS category_name,sc.name AS subcategory_name,ic.name AS itemcategory_name,isc.name AS item_subcategory_name`;
const safeLike=(v:string)=>v.replace(/[\\%_]/g,x=>'\\'+x);
const dbOrError=()=>localAccountDatabase();
const getParams=(req:NextRequest)=>new URL(req.url).searchParams;
const deleted=(p:URLSearchParams)=>bool(p.get('getDeleted'))?1:0;
const exclude=(p:URLSearchParams)=>bool(p.get('excludeItem'))?' AND NOT EXISTS (SELECT 1 FROM products p WHERE p.item_id=i.item_id)':'';
const serialize=(r:RowDataPacket)=>({...r,getStatus:Number(r.status)===1?'Active':'Inactive'});

export async function itemsRead(req:NextRequest,mode:'list'|'count'|'grid'|'graph'|'by-id',rawId?:string):Promise<Response>{
 const db=dbOrError();if(!db)return issue('Local database unavailable.');
 const p=getParams(req);
 try{
  if(mode==='count'){
   const [rows]=await db.execute<RowDataPacket[]>(`SELECT (SELECT COUNT(*) FROM categories WHERE is_delete=0) categories,(SELECT COUNT(*) FROM sub_categories WHERE is_delete=0) subCategories,(SELECT COUNT(*) FROM item_category WHERE is_delete=0) itemCategories,(SELECT COUNT(*) FROM item_subcategory WHERE is_delete=0) itemSubCategories,(SELECT COUNT(*) FROM items WHERE is_delete=0) items`);
   return respond(rows[0]??{});
  }
  if(mode==='graph'){
   const [items]=await db.execute<RowDataPacket[]>('SELECT item_id AS id,name FROM items WHERE status=1 AND is_delete=0 ORDER BY item_id ASC');
   const [counts]=await db.execute<RowDataPacket[]>('SELECT item_id,is_approve,COUNT(product_id) AS count FROM products WHERE is_delete=0 GROUP BY item_id,is_approve');
   const approved=new Map<number,number>(),other=new Map<number,number>();
   for(const r of counts){const dest=Number(r.is_approve)===1?approved:other;dest.set(Number(r.item_id),Number(r.count));}
   return respond({labels:items.map(r=>r.name),datasets:[{label:'Approved',backgroundColor:'#4CAF50',data:items.map(r=>approved.get(Number(r.id))??0)},{label:'Unapproved',backgroundColor:'#FF5722',data:items.map(r=>other.get(Number(r.id))??0)}]});
  }
  if(mode==='by-id'){
   const id=integer(rawId);if(id===null)return issue('Invalid item ID.',400);
   const [rows]=await db.execute<RowDataPacket[]>(`SELECT ${rowSelect},ui.file AS file_name FROM items i LEFT JOIN upload_images ui ON ui.upload_image_id=i.file_id WHERE i.item_id=? LIMIT 1`,[id]);
   return rows.length?respond(rows[0]):issue('Item not found',404);
  }
  const where=`i.is_delete=?${exclude(p)}`;
  if(mode==='list'){
   const [rows]=await db.execute<RowDataPacket[]>(`SELECT ${rowSelect},${names} FROM items i ${joins} WHERE ${where} ORDER BY i.item_id ASC`,[deleted(p)]);
   return respond(rows.map(serialize));
  }
  const page=integer(p.get('page')??'1'),limit=integer(p.get('limit')??'10');
  if(!page||!limit||limit>100||page>100000)return issue('Invalid pagination.',400);
  const allowed:Record<string,string>={id:'i.item_id',name:'i.name',category_id:'i.category_id',subcategory_id:'i.subcategory_id',item_category_id:'i.item_category_id',item_sub_category_id:'i.item_sub_category_id',category_name:'c.name',subcategory_name:'sc.name',itemcategory_name:'ic.name',item_subcategory_name:'isc.name',created_at:'i.created_at',updated_at:'i.updated_at'};
  const sortBy=p.get('sortBy')??'id',sort=p.get('sort')==='DESC'?'DESC':'ASC';
  const order=allowed[sortBy]??'i.item_id';
  const search=(p.get('search')??'').trim().slice(0,100);
  const searchSql=search?` AND (i.name LIKE ? OR ic.name LIKE ? OR isc.name LIKE ?)` :'';
  const params:(number|string)[]=[deleted(p)];if(search){const term=`%${safeLike(search)}%`;params.push(term,term,term);}
  const [tot]=await db.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM items i WHERE ${where}`,[deleted(p)]);
  const [cnt]=await db.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM items i ${joins} WHERE ${where}${searchSql}`,params);
  const [rows]=await db.query<RowDataPacket[]>(`SELECT ${rowSelect},${names},ui.file AS file_name FROM items i ${joins} LEFT JOIN upload_images ui ON ui.upload_image_id=i.file_id WHERE ${where}${searchSql} ORDER BY ${order} ${sort},i.item_id ASC LIMIT ? OFFSET ?`,[...params,limit,(page-1)*limit]);
  return respond({data:rows.map(r=>({id:r.id,name:r.name,status:r.status,category_id:r.category_id,subcategory_id:r.subcategory_id,category_name:r.category_name,subcategory_name:r.subcategory_name,itemcategory_name:r.itemcategory_name,item_subcategory_name:r.item_subcategory_name,file_id:r.file_id,file_name:r.file_name,is_delete:r.is_delete,created_at:r.created_at,updated_at:r.updated_at})),totalRecords:Number(tot[0]?.total??0),filteredRecords:Number(cnt[0]?.total??0)});
 }catch{return issue();}
}

const hierarchyFields=['category_id','subcategory_id','item_category_id','item_sub_category_id'] as const;
export async function itemsHierarchy(req:NextRequest,raw:Record<string,string>,all:boolean):Promise<Response>{
 const db=dbOrError();if(!db)return issue('Local database unavailable.');
 const ids=hierarchyFields.map(k=>integer(raw[k]));if(ids.some(x=>x===null))return issue('Invalid hierarchy identifiers.',400);
 const active=all?'':' AND i.status=1 AND c.status=1 AND c.is_delete=0 AND sc.status=1 AND sc.is_delete=0 AND ic.status=1 AND isc.status=1';
 try{
  const [rows]=await db.execute<RowDataPacket[]>(`SELECT ${rowSelect},${names} FROM items i INNER JOIN categories c ON c.category_id=i.category_id INNER JOIN sub_categories sc ON sc.sub_category_id=i.subcategory_id INNER JOIN item_category ic ON ic.item_category_id=i.item_category_id INNER JOIN item_subcategory isc ON isc.item_subcategory_id=i.item_sub_category_id WHERE i.category_id=? AND i.subcategory_id=? AND i.item_category_id=? AND i.item_sub_category_id=? AND i.is_delete=0${active} ORDER BY i.item_id ASC`,ids);
  return rows.length?respond(rows):issue('No item sub categories found for the given category, subcategory, itemcategory, itemsubcategory.',404);
 }catch{return issue();}
}

const arrays=['categories','subcategories','itemCategories','itemSubCategories'] as const;
export async function itemsSelected(req:NextRequest):Promise<Response>{
 let body:Record<string,unknown>;
 if(!req.headers.get('content-type')?.startsWith('application/json'))return issue('JSON body required.',400);
 try{body=await req.json() as Record<string,unknown>;}catch{return issue('Invalid JSON.',400);}
 const ids=arrays.map(key=>{const arr=body?.[key];return Array.isArray(arr)&&arr.length>0&&arr.length<=100?arr.map(x=>integer(String(x))):[];});
 if(ids.some(a=>!a.length||a.some(v=>v===null)))return issue('categories[], subcategories[], itemCategories[], and itemSubCategories[] arrays are required and cannot be empty.',400);
 const db=dbOrError();if(!db)return issue('Local database unavailable.');
 const fields=['i.category_id','i.subcategory_id','i.item_category_id','i.item_sub_category_id'];
 const predicates=ids.map((a,j)=>`${fields[j]} IN (${a.map(()=>'?').join(',')})`);
 const vals=ids.flat() as number[];
 try{
  const [rows]=await db.query<RowDataPacket[]>(`SELECT ${rowSelect},${names} FROM items i ${joins} WHERE i.status=1 AND i.is_delete=0 AND ${predicates.join(' AND ')} ORDER BY i.item_id ASC`,vals);
  if(!rows.length)return issue('No items found for the given category, subcategory, item category, and item subcategory filters.',404);
  const [counts]=await db.query<RowDataPacket[]>(`SELECT p.item_id,COUNT(p.product_id) AS count FROM products p INNER JOIN users u ON u.user_id=p.user_id WHERE p.is_delete=0 AND p.is_approve=1 AND p.status=1 AND u.status=1 AND u.is_approve=1 AND u.is_delete=0 AND p.category IN (${ids[0].map(()=>'?').join(',')}) AND p.sub_category IN (${ids[1].map(()=>'?').join(',')}) AND p.item_category_id IN (${ids[2].map(()=>'?').join(',')}) AND p.item_subcategory_id IN (${ids[3].map(()=>'?').join(',')}) GROUP BY p.item_id`,vals);
  const map=new Map<number,number>(counts.map(r=>[Number(r.item_id),Number(r.count)]));
  return respond(rows.map(r=>({...serialize(r),item_category_name:r.itemcategory_name,item_subcategory_name:r.item_subcategory_name,product_count:map.get(Number(r.id))??0})));
 }catch{return issue();}
}
export function itemWriteGate(req:NextRequest, env:NodeJS.ProcessEnv=process.env):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 if(env.NODE_ENV==='production'||env.SOURCEINDIA_ITEMS_QA_WRITES!=='1')return issue('Items writes disabled.',403);
 if(!['127.0.0.1','localhost','::1'].includes((env.DB_HOST??'').toLowerCase()))return issue('Isolated QA database required.',403);
 const name=env.DB_NAME??'';
 if(!name||name!==env.SOURCEINDIA_ITEMS_QA_DB_NAME||!/(qa|test|sandbox)/i.test(name))return issue('Isolated QA database required.',403);
 const token=env.SOURCEINDIA_ITEMS_QA_TOKEN??'';
 const header=req.headers.get('authorization')??'';
 const supplied=header.startsWith('Bearer ')?header.slice(7):'';
 if(token.length<32||Buffer.byteLength(supplied)!==Buffer.byteLength(token)||!timingSafeEqual(Buffer.from(token),Buffer.from(supplied)))return issue('QA authorization required.',401);
 const origin=req.headers.get('origin');if(origin){try{if(new URL(origin).origin!==new URL(req.url).origin)return issue('Cross-origin writes forbidden.',403);}catch{return issue('Invalid origin.',403);}}
 return null;
}
export async function createItem(req:NextRequest):Promise<Response>{
 const denied=itemWriteGate(req);if(denied)return denied;
 if(isolatedUploadsEnabled())return (await import('@/lib/isolatedCatalogueWrites')).createCatalogueEntry(req,true);
 // Original Express create always inserts an upload_images row. No file operation is
 // attempted until an isolated QA upload service is explicitly implemented.
 return issue('Item image-upload create requires isolated QA storage; operation disabled.',422);
}
export async function deleteSelectedItems(req:NextRequest):Promise<Response>{
 const denied=itemWriteGate(req);if(denied)return denied;
 if(!req.headers.get('content-type')?.startsWith('application/json'))return issue('JSON required.',400);
 let body:{ids?:unknown};try{body=await req.json();}catch{return issue('Invalid JSON.',400);}
 if(!Array.isArray(body?.ids)||!body.ids.length||body.ids.length>100||body.ids.some(v=>integer(String(v))===null))return issue('Please provide an array of IDs to delete.',400);
 const ids=[...new Set(body.ids.map(v=>Number(v)))];
 const db=dbOrError();if(!db)return issue('Local database unavailable.');
 const conn=await db.getConnection();
 try{await conn.beginTransaction();
  const [rows]=await conn.query<RowDataPacket[]>(`SELECT item_id FROM items WHERE item_id IN (${ids.map(()=>'?').join(',')}) AND is_delete=0 FOR UPDATE`,ids);
  if(!rows.length){await conn.rollback();return issue('No Item found with the given IDs.',404);}
  await conn.query<ResultSetHeader>(`UPDATE items SET is_delete=1,updated_at=NOW() WHERE item_id IN (${ids.map(()=>'?').join(',')})`,ids);
  await conn.commit();return respond({message:`${rows.length} Item(s) deleted successfully.`});
 }catch{await conn.rollback();return issue();}finally{conn.release();}
}
