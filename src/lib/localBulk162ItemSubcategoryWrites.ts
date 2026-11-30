import 'server-only';
import type {NextRequest} from 'next/server';
import type {RowDataPacket, ResultSetHeader, PoolConnection} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {qaGate} from '@/lib/localBulk161ItemSubcategory';

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const fail=(message:string,status=400)=>reply({message},status);
const validId=(v:unknown):number|null=>/^[1-9][0-9]{0,14}$/.test(String(v))&&Number.isSafeInteger(Number(v))?Number(v):null;
const flag=(v:unknown)=>v===0||v===1?v:null;
const idColumns=['category_id','subcategory_id','item_category_id'] as const;
const columns=['name','category_id','subcategory_id','item_category_id','status'] as const;
type Subcategory=RowDataPacket&{item_subcategory_id:number;name:string;status:number;file_id:number|null;is_delete:number};
async function record(c:PoolConnection,id:number){const [rows]=await c.execute<Subcategory[]>('SELECT item_subcategory_id,name,status,file_id,is_delete FROM item_subcategory WHERE item_subcategory_id=? FOR UPDATE',[id]);return rows[0]??null;}
async function syncKeyword(c:PoolConnection,id:number,name:string,status:number){
 const [main]=await c.execute<RowDataPacket[]>('SELECT product_keyword_id FROM product_keywords WHERE item_subcategory_id=? AND is_main=1 LIMIT 1 FOR UPDATE',[id]);
 let keyword=main[0];
 if(!keyword){const [legacy]=await c.execute<RowDataPacket[]>('SELECT product_keyword_id FROM product_keywords WHERE item_subcategory_id=? AND LOWER(name)=LOWER(?) LIMIT 1 FOR UPDATE',[id,name.trim().toLowerCase()]);keyword=legacy[0];}
 const slug=name.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'item';
 if(keyword){await c.execute<ResultSetHeader>('UPDATE product_keywords SET name=?,slug=?,status=?,is_main=1,updated_at=NOW() WHERE product_keyword_id=?',[name,slug,status,keyword.product_keyword_id]);}
 else {await c.execute<ResultSetHeader>('INSERT INTO product_keywords (name,slug,item_subcategory_id,status,is_main) VALUES (?,?,?,?,1)',[name,slug,id,status]);}
}
async function bodyObject(req:NextRequest){
 if(!(req.headers.get('content-type')??'').toLowerCase().startsWith('application/json'))return null;
 if(Number(req.headers.get('content-length')??0)>16384)return null;
 try{const b:unknown=await req.json();return b&&typeof b==='object'&&!Array.isArray(b)?b as Record<string,unknown>:null;}catch{return null;}
}
export async function modify(req:NextRequest,raw:string,mode:'update'|'delete'|'status'|'delete_status'){
 const denied=qaGate(req);if(denied)return denied;
 const id=validId(raw);if(id===null)return fail('Invalid Item Sub Category ID.');
 let changes:Record<string,string|number>={};
 if(mode!=='delete'){
  const b=await bodyObject(req);if(!b)return fail('Valid JSON object required.');
  const allowed=mode==='update'?columns:[mode==='status'?'status':'is_delete'];
  if(Object.keys(b).some(k=>!allowed.includes(k as never)))return fail('Unexpected field in request.');
  if(mode==='update'){
   if(Object.keys(b).length!==columns.length)return fail('name, category_id, subcategory_id, item_category_id, and status are required.');
   if(typeof b.name!=='string'||!b.name.trim()||b.name.trim().length>190)return fail('Invalid name.');
   changes.name=b.name.trim();
   for(const col of idColumns){const n=validId(b[col]);if(!n)return fail('Invalid '+col);changes[col]=n;}
   const n=flag(b.status);if(n===null)return fail('Invalid status. Use 0 or 1.');changes.status=n;
  }else{const k=mode==='status'?'status':'is_delete';if(Object.keys(b).length!==1||flag(b[k])===null)return fail('Invalid '+k+'. Use 0 or 1.');changes[k]=flag(b[k])!;}
 }
 const db=localAccountDatabase();if(!db)return fail('Local database unavailable.',503);
 let conn:PoolConnection;try{conn=await db.getConnection();}catch{return fail('Local database unavailable.',503);}
 try{
  await conn.beginTransaction();
  const old=await record(conn,id);
  if(!old){await conn.rollback();return fail('Item Sub Category not found',404);}
  if(mode==='delete'||(mode==='delete_status'&&changes.is_delete===1)){
   const [linked]=await conn.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM products WHERE item_subcategory_id=?',[id]);
   const n=Number(linked[0]?.n??0);if(n){await conn.rollback();return fail(`Item Sub Category cannot be deleted because it is used in ${n} product(s).`,409);}
  }
  if(mode==='delete'){
   // Express deletes image files and upload_images metadata. Refuse rather than risk orphaning or deleting original storage.
   if(Number(old.file_id)>0){await conn.rollback();return fail('Linked image requires isolated QA asset cleanup; deletion blocked.',409);}
   await conn.execute<ResultSetHeader>('DELETE FROM product_keywords WHERE item_subcategory_id=? AND is_main=1',[id]);
   await conn.execute<ResultSetHeader>('DELETE FROM item_subcategory WHERE item_subcategory_id=?',[id]);
   await conn.commit();return reply({message:'Item Sub Category deleted successfully'});
  }
  if(mode==='update'){
   // Existing image retained; uploads are rejected above. Check cross-taxonomy name conflicts without writing conflict logs.
   const [conflicts]=await conn.execute<RowDataPacket[]>(`SELECT 'category' AS source FROM categories WHERE LOWER(name)=LOWER(?) LIMIT 1`,[changes.name]);
   const [sub]=await conn.execute<RowDataPacket[]>('SELECT sub_category_id FROM sub_categories WHERE LOWER(name)=LOWER(?) LIMIT 1',[changes.name]);
   const [item]=await conn.execute<RowDataPacket[]>('SELECT item_category_id FROM item_category WHERE LOWER(name)=LOWER(?) LIMIT 1',[changes.name]);
   const [same]=await conn.execute<RowDataPacket[]>('SELECT item_subcategory_id FROM item_subcategory WHERE LOWER(name)=LOWER(?) AND item_subcategory_id<>? LIMIT 1',[changes.name,id]);
   if(conflicts.length||sub.length||item.length||same.length){await conn.rollback();return reply({error:'Item Sub Category name already exists. Please check logs.'},400);}
  }
  const keys=Object.keys(changes);await conn.execute<ResultSetHeader>(`UPDATE item_subcategory SET ${keys.map(k=>`${k}=?`).join(',')},updated_at=NOW() WHERE item_subcategory_id=?`,[...keys.map(k=>changes[k]),id]);
  if(mode==='delete_status'&&changes.is_delete===1){await conn.execute<ResultSetHeader>('DELETE FROM product_keywords WHERE item_subcategory_id=? AND is_main=1',[id]);}
  else if(!(mode==='status'&&Number(old.is_delete)===1)){await syncKeyword(conn,id,String(changes.name??old.name),Number(changes.status??old.status));}
  const [rows]=await conn.execute<RowDataPacket[]>('SELECT * FROM item_subcategory WHERE item_subcategory_id=? LIMIT 1',[id]);
  await conn.commit();
  return reply({message:mode==='update'?'Item Sub Category updated':mode==='status'?'Status updated':'Item Sub Category delete status updated',itemSubCategory:rows[0]});
 }catch{try{await conn.rollback();}catch{}return fail('Item Sub Category write unavailable.',503);}finally{conn.release();}
}
export const update=(r:NextRequest,id:string)=>modify(r,id,'update');
export const remove=(r:NextRequest,id:string)=>modify(r,id,'delete');
export const patchStatus=(r:NextRequest,id:string)=>modify(r,id,'status');
export const patchDeleteStatus=(r:NextRequest,id:string)=>modify(r,id,'delete_status');
