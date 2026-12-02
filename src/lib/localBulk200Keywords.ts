/** BULK200: native Keyword /all and /:id.
 * Legacy GETs secretly synchronize product_keywords. Normal GETs are READ ONLY;
 * explicit, admin-authorized, isolated QA ?bulk200_sync=1 can reproduce writes.
 * A read-only response with pending changes is not full Express behavior parity.
 */
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {randomBytes} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {bulk200Json as reply,bulk200Id,bulk200QaGate,bulk200VerifyDb} from '@/lib/localBulk200Safety';

const select=`SELECT s.*,s.item_subcategory_id AS id,
 u.upload_image_id AS upload_id,u.file AS upload_filename,
 c.category_id AS cat_id,c.name AS cat_name,
 sc.sub_category_id AS subcat_id,sc.name AS subcat_name,
 ic.item_category_id AS itemcat_id,ic.name AS itemcat_name
 FROM item_subcategory s
 LEFT JOIN upload_images u ON u.upload_image_id=s.file_id
 LEFT JOIN categories c ON c.category_id=s.category_id
 LEFT JOIN sub_categories sc ON sc.sub_category_id=s.subcategory_id
 LEFT JOIN item_category ic ON ic.item_category_id=s.item_category_id`;
const image=(r:RowDataPacket)=>{const {upload_id,upload_filename,cat_id,cat_name,subcat_id,subcat_name,itemcat_id,itemcat_name,...item}=r;
 return {...item,UploadImage:upload_id==null?null:{id:upload_id,file:upload_filename},
 Categories:cat_id==null?null:{id:cat_id,name:cat_name},SubCategories:subcat_id==null?null:{id:subcat_id,name:subcat_name},
 ItemCategory:itemcat_id==null?null:{id:itemcat_id,name:itemcat_name},file_name:upload_filename??null};};
const syncRequested=(req:NextRequest)=>req.nextUrl.searchParams.get('bulk200_sync')==='1';
const keywordName=(row:RowDataPacket)=>String(row.name??'').trim();
const desiredStatus=(row:RowDataPacket)=>Number(row.status)===0?0:1;
async function syncKeyword(conn:PoolConnection,row:RowDataPacket,doWrite:boolean,hasCode:boolean,hasSlug:boolean):Promise<Record<string,unknown>>{
 const name=keywordName(row);if(!name)return {action:'skipped',reason:'Empty item subcategory name'};
 const [existing]=await conn.execute<RowDataPacket[]>(`SELECT product_keyword_id AS id,name,status,is_main FROM product_keywords
  WHERE item_subcategory_id=? AND LOWER(name)=? ORDER BY product_keyword_id ASC LIMIT 1 ${doWrite?'FOR UPDATE':''}`,[Number(row.id),name.toLowerCase()]);
 const k=existing[0],status=desiredStatus(row);
 if(k){
  if(Number(k.status)===status&&Number(k.is_main)===1)return {action:'exists',keyword_id:k.id,keyword_name:k.name};
  if(!doWrite)return {action:'would_update',keyword_id:k.id,keyword_name:k.name};
  await conn.execute<ResultSetHeader>('UPDATE product_keywords SET status=?,is_main=1,updated_at=NOW() WHERE product_keyword_id=?',[status,k.id]);
  return {action:'updated',keyword_id:k.id,keyword_name:k.name};
 }
 if(!doWrite)return {action:'would_create',keyword_name:name};
 const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 // The code column is optional in the original Express model.
 const code=hasCode?`PKW-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`:null;
 const fields=['name',...(hasSlug?['slug']:[]),'item_subcategory_id','status','is_main',...(hasCode?['code']:[]),'created_at','updated_at'];
 const args=[name,...(hasSlug?[slug]:[]),Number(row.id),status,1,...(hasCode?[code!]:[])];
 const sql=`INSERT INTO product_keywords (${fields.join(',')}) VALUES (${args.map(()=>'?').join(',')},NOW(),NOW())`;
 const [created]=await conn.execute<ResultSetHeader>(sql,args);
 return {action:'created',keyword_id:created.insertId,keyword_name:name};
}
async function keywordRead(req:NextRequest,id:string|null){
 const query=req.nextUrl.searchParams;
 if([...query.keys()].some(k=>k!=='bulk200_sync')||query.getAll('bulk200_sync').length>1
   ||(query.has('bulk200_sync')&&!['0','1'].includes(query.get('bulk200_sync')??'')))return reply({message:'Invalid query parameters.'},400);
 let key:number|null=null;
 if(id!==null){key=bulk200Id(id);if(key===null)return reply({message:'Invalid item sub category id'},400);}
 const doWrite=syncRequested(req);
 if(doWrite){const denied=bulk200QaGate(req,'BULK200_KEYWORD_SYNC_ENABLED');if(denied)return denied;}
 const pool=localAccountDatabase();if(!pool)return reply({message:'Local database not configured.'},503);
 const conn=await pool.getConnection().catch(()=>null);if(!conn)return reply({message:'Keyword DB unavailable.'},503);
 let active=false;
 try{
  if(doWrite){await bulk200VerifyDb(conn);await conn.beginTransaction();active=true;}
  // Protect against accidental unbounded sync. Read mode also has a predictable cap.
  const [rows]=await conn.execute<RowDataPacket[]>(select+(key===null?' ORDER BY s.item_subcategory_id ASC LIMIT 5001':
   ' WHERE s.item_subcategory_id=? LIMIT 1'),key===null?[]:[key]);
  if(key!==null&&!rows.length){if(active){await conn.rollback();active=false;}return reply({message:'Item Sub Category not found'},404);}
  if(rows.length>5000){if(active){await conn.rollback();active=false;}return reply({message:'Too many keywords to process in one request.'},413);}
  let hasCode=false,hasSlug=false;
  if(doWrite){const [cols]=await conn.execute<RowDataPacket[]>(`SELECT COLUMN_NAME FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='product_keywords' AND COLUMN_NAME IN ('code','slug')`);
   hasCode=cols.some(x=>x.COLUMN_NAME==='code');hasSlug=cols.some(x=>x.COLUMN_NAME==='slug');}
  const output=[];
  for(const row of rows){const sync=await syncKeyword(conn,row,doWrite,hasCode,hasSlug);output.push({...image(row),keyword_sync:sync});}
  if(active){await conn.commit();active=false;}
  return reply(key===null?output:output[0]);
 }catch{return reply({message:'Keyword synchronization unavailable; no parity claim.'},503);}
 finally{if(active)try{await conn.rollback();}catch{}conn.release();}
}
export const bulk200KeywordsAll=(req:NextRequest)=>keywordRead(req,null);
export const bulk200KeywordDetail=(req:NextRequest,id:string)=>keywordRead(req,id);
