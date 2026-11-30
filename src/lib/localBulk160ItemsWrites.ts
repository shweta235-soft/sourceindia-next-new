import type {NextRequest} from 'next/server';
import type {RowDataPacket,ResultSetHeader,PoolConnection} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {itemWriteGate} from '@/lib/localBulk159Items';

const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const error=(message:string,status=400)=>json({message},status);
const num=(v:unknown)=>((typeof v==='number'||typeof v==='string')&&/^[1-9]\d{0,14}$/.test(String(v))&&Number.isSafeInteger(Number(v)))?Number(v):null;
const value01=(v:unknown)=>v===0||v===1?v:null;
const columns=['name','category_id','subcategory_id','item_category_id','item_sub_category_id','status'] as const;
const idFields=['category_id','subcategory_id','item_category_id','item_sub_category_id'] as const;
type Item=RowDataPacket&{item_id:number,file_id:number|null};
async function record(conn:PoolConnection,id:number){const [rows]=await conn.execute<Item[]>('SELECT item_id,file_id FROM items WHERE item_id=? FOR UPDATE',[id]);return rows[0]??null;}
async function run(req:NextRequest,rawId:string,mode:'update'|'delete'|'status'|'is_delete'){
 const gate=itemWriteGate(req);if(gate)return gate;
 const id=num(rawId);if(id===null)return error('Invalid item ID.');
 let body:Record<string,unknown>={};
 if(mode!=='delete'){
  const contentType=req.headers.get('content-type')??'';
  if(!contentType.toLowerCase().startsWith('application/json'))return error('JSON body required; file uploads are not supported by this QA endpoint.',415);
  try{const parsed=await req.json();if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return error('Invalid JSON object.');body=parsed as Record<string,unknown>;}catch{return error('Invalid JSON.');}
 }
 const updates:Record<string,string|number>={};
 if(mode==='update'){
  // Original Express accepts multipart upload. Never claim success when asset operations are required.
  if('file' in body||'file_id' in body||'image' in body)return error('Image updates require isolated QA asset storage.',422);
  for(const key of Object.keys(body))if(!columns.includes(key as typeof columns[number]))return error('Unsupported field: '+key);
  if(typeof body.name!=='string'||!body.name.trim()||body.name.trim().length>190)return error('Invalid item name.');
  updates.name=body.name.trim();
  for(const field of idFields){const n=num(body[field]);if(n===null)return error('Invalid '+field+'.');updates[field]=n;}
  const status=value01(body.status);if(status===null)return error('Invalid status. Use 1 (Active) or 0 (Deactive).');updates.status=status;
 } else if(mode==='status'||mode==='is_delete'){
  if(Object.keys(body).length!==1||!(mode in body))return error('Expected only '+mode+'.');
  const n=value01(body[mode]);if(n===null)return error(mode==='status'?'Invalid status. Use 1 (Active) or 0 (Deactive).':'Invalid delete status. Use 1 (Deleted) or 0 (Restored).');
  updates[mode]=n;
 }
 const pool=localAccountDatabase();if(!pool)return error('Local database unavailable.',503);
 let conn:PoolConnection;try{conn=await pool.getConnection();}catch{return error('Local database unavailable.',503);}
 try{
  await conn.beginTransaction();const existing=await record(conn,id);
  if(!existing){await conn.rollback();return error('Item not found',404);}
  if(mode==='delete'){
   // Express hard-delete removes an associated file and upload_images entry. Block rather than orphaning them.
   if(Number(existing.file_id)>0){await conn.rollback();return error('Item has an image; isolated QA asset deletion required.',409);}
   const [related]=await conn.execute<RowDataPacket[]>('SELECT product_id FROM products WHERE item_id=? LIMIT 1',[id]);
   if(related.length){await conn.rollback();return error('Item has linked products; deletion blocked.',409);}
   await conn.execute<ResultSetHeader>('DELETE FROM items WHERE item_id=?',[id]);
   await conn.commit();return json({message:'Item deleted successfully'});
  }
  const keys=Object.keys(updates);const values=keys.map(k=>updates[k]);
  await conn.execute<ResultSetHeader>(`UPDATE items SET ${keys.map(k=>`${k}=?`).join(',')},updated_at=NOW() WHERE item_id=?`,[...values,id]);
  const [rows]=await conn.execute<RowDataPacket[]>('SELECT * FROM items WHERE item_id=? LIMIT 1',[id]);
  await conn.commit();
  return json({message:mode==='update'?'Item updated':mode==='status'?'Status updated':'Item delete status updated',items:rows[0]});
 }catch{try{await conn.rollback();}catch{}return error('Item write unavailable.',503);}finally{conn.release();}
}
export const updateItem=(req:NextRequest,id:string)=>run(req,id,'update');
export const deleteItem=(req:NextRequest,id:string)=>run(req,id,'delete');
export const patchItem=(req:NextRequest,id:string,field:'status'|'is_delete')=>run(req,id,field);
