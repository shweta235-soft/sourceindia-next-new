import {productImageReferences} from '@/lib/productImageReferences';
/** BULK188: Native Express products conversion (eleven method/path operations).
 * Database and original React source remain untouched at installation.
 * Mutations require explicit isolated QA environment and verified admin session.
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import 'server-only';
import type {NextRequest} from 'next/server';
import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {randomUUID} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {ownBearer} from '@/lib/localBulk183UsersCore';
import {rename,unlink,lstat} from 'node:fs/promises';
import {resolve,relative,isAbsolute,dirname,sep} from 'node:path';

type V=string|number|null;
type R=RowDataPacket;
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const invalid=(message='Invalid request')=>json({message},400);
const unavailable=()=>json({message:'Local database not configured'},503);
const fail=()=>json({message:'Product service error'},500);
const pos=(v:unknown):number|null=>/^[1-9]\d{0,13}$/.test(String(v??''))&&Number.isSafeInteger(Number(v))?Number(v):null;
const flag=(v:unknown):number|null=>(v===0||v===1)?v:null;
const one=(v:unknown,max=300)=>typeof v==='string'&&v.trim().length>0&&v.length<=max?v.trim():null;
const q=(req:NextRequest)=>new URL(req.url).searchParams;
const rows=async(db:{execute:PoolConnection['execute']},sql:string,values:V[]=[]):Promise<R[]>=>{const [result]=await db.execute<R[]>(sql,values);return result;};
const write=async(db:{execute:PoolConnection['execute']},sql:string,values:V[]=[]):Promise<ResultSetHeader>=>{const [result]=await db.execute<ResultSetHeader>(sql,values);return result;};
const db=()=>localAccountDatabase();
const existsSession=(req:NextRequest)=>Boolean(readAdminSession(req.cookies.get(adminSessionCookie)?.value));
const hostOk=()=>['127.0.0.1','localhost','::1'].includes((process.env.DB_HOST??'').trim().toLowerCase());
export function qaGuard(req:NextRequest,extra=false):Response|null{
 if(productionWritesEnabled())return productionAdminWriteGate(req);

 const name=(process.env.DB_NAME??'').trim();
 if(process.env.NODE_ENV==='production'||process.env.BULK188_WRITES_ENABLED!=='1'||!hostOk()||
   !/(^|[-_])(qa|test|sandbox)([-_]|$)/i.test(name)||process.env.BULK188_QA_DB_ACK!==name)
  return json({message:'BULK188 mutations disabled outside isolated QA database'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')
  return json({message:'Same-origin request required'},403);
 if(!existsSession(req))return json({message:'Admin session required'},401);
 if(extra&&process.env.BULK188_KEYWORD_SYNC_ACK!=='I_ACKNOWLEDGE_QA_KEYWORD_WRITES')
  return json({message:'Keyword synchronization not authorized'},403);
 return null;
}
function reviewQaGuard(req:NextRequest):Response|null{
 const name=(process.env.DB_NAME??'').trim();
 if(process.env.NODE_ENV==='production'||productionWritesEnabled()||process.env.BULK188_REVIEW_WRITES_ENABLED!=='1'||
   !hostOk()||!/(^|[-_])(qa|test|sandbox)([-_]|$)/i.test(name)||process.env.BULK188_REVIEW_QA_DB_ACK!==name)
  return json({message:'Company reviews are available only in the isolated QA database'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')
  return json({message:'Same-origin request required'},403);
 return null;
}
async function body(req:NextRequest):Promise<Record<string,unknown>|null>{
 if(!req.headers.get('content-type')?.includes('application/json')||Number(req.headers.get('content-length')||0)>65536)return null;
 try {const val:unknown=await req.json();return val&&typeof val==='object'&&!Array.isArray(val)?val as Record<string,unknown>:null;}catch{return null;}
}
const nil=(v:unknown)=>v===null||v===undefined||v==='';
const whereEq=(p:URLSearchParams,col:string,key:string,conditions:string[],args:V[])=>{
 const raw=p.get(key);if(nil(raw))return true;const isFlag=key==='is_approve'||key==='product_status';const id=isFlag ? (raw==='0'||raw==='1'||raw==='2' ? Number(raw) : null) : pos(raw);if(id===null)return false;
 conditions.push(col+'=?');args.push(id);return true;
};
const like=(v:string)=>'%'+v.replace(/[!%_]/g,c=>'!'+c)+'%';
const monthStart=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),1);};
function dateSpan(p:URLSearchParams):[Date,Date]|null|false{
 const raw=(p.get('dateRange')??'').toLowerCase().replace(/\s+/g,'');if(!raw)return null;
 const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 let a:Date,b=now;
 switch(raw){
  case 'today':a=today;break;
  case 'yesterday':a=new Date(today.getTime()-86400000);b=new Date(today.getTime()-1);break;
  case 'last7days':a=new Date(today.getTime()-6*86400000);break;
  case 'last30days':a=new Date(today.getTime()-29*86400000);break;
  case 'thismonth':a=monthStart();break;
  case 'lastmonth':a=new Date(today.getFullYear(),today.getMonth()-1,1);b=new Date(new Date(today.getFullYear(),today.getMonth(),1).getTime()-1);break;
  case 'customrange':{
   const s=p.get('startDate')??'',e=p.get('endDate')??'';
   if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!/^\d{4}-\d{2}-\d{2}$/.test(e))return false;
   a=new Date(`${s}T00:00:00.000Z`);b=new Date(`${e}T23:59:59.999Z`);
   if(!Number.isFinite(a.valueOf())||!Number.isFinite(b.valueOf())||a>b)return false;
   break;
  }
  default:{if(!/^\d{1,4}$/.test(raw)||Number(raw)<1||Number(raw)>3650)return false;a=new Date(today.getTime()-(Number(raw)-1)*86400000);}
 }
 return [a,b];
}
function addSpan(p:URLSearchParams,where:string[],values:V[],column:string):boolean{
 const span=dateSpan(p);if(span===false)return false;
 if(span){where.push(`${column} BETWEEN ? AND ?`);values.push(span[0].toISOString().slice(0,19).replace('T',' '),span[1].toISOString().slice(0,19).replace('T',' '));}
 return true;
}
const cap=(s:string,max=200)=>s.length<=max?s:null;
const groupIds=(v:string|null)=>{
 if(!v)return [] as number[];
 const chunks=v.split(',');if(chunks.length>100)return null;
 const ids=chunks.map(pos);return ids.some(x=>x===null)?null:ids as number[];
};
const categoryJoins=`FROM products p
 LEFT JOIN categories ca ON ca.category_id=p.category
 LEFT JOIN sub_categories sc ON sc.sub_category_id=p.sub_category
 LEFT JOIN item_category ic ON ic.item_category_id=p.item_category_id
 LEFT JOIN item_subcategory isc ON isc.item_subcategory_id=p.item_subcategory_id
 LEFT JOIN items it ON it.item_id=p.item_id
 LEFT JOIN product_keywords kw ON kw.product_keyword_id=p.keyword_id
 LEFT JOIN company_info ci ON ci.company_id=p.company_id
 LEFT JOIN upload_images img ON img.upload_image_id=p.file_id`;
export async function productCount(req:NextRequest){
 const pool=db();if(!pool)return unavailable();
 try {const [count,approved,draft,monthly]=await Promise.all([
 rows(pool,'SELECT COUNT(*) AS n FROM products WHERE is_delete=0'),
 rows(pool,'SELECT COUNT(*) AS n FROM products WHERE is_delete=0 AND is_approve=1'),
 rows(pool,'SELECT COUNT(*) AS n FROM products WHERE is_delete=0 AND is_approve=0'),
 rows(pool,'SELECT COUNT(*) AS n FROM products WHERE created_at BETWEEN ? AND NOW()',[monthStart().toISOString().slice(0,19).replace('T',' ')])
 ]);return json({total:Number(count[0]?.n||0),statusPublic:Number(approved[0]?.n||0),statusDraft:Number(draft[0]?.n||0),addedThisMonth:Number(monthly[0]?.n||0)});
 }catch{return fail();}
}
function prodMap(r:R){return {
 id:r.id,title:r.title,slug:r.slug,code:r.code,article_number:r.article_number,category:r.category,category_name:r.category_name,
 sub_category:r.sub_category,subcategory_name:r.subcategory_name,item_category_id:r.item_category_id,item_category_name:r.item_category_name,
 item_subcategory_id:r.item_subcategory_id,item_subcategory_name:r.item_subcategory_name,item_id:r.item_id,item_name:r.item_name,
 keyword_id:r.keyword_id,keyword_name:r.keyword_name,color_name:null,company_id:r.company_id,company_name:r.company_name,
 company_slug:r.company_slug,file_id:r.file_id,file_name:r.file_name,status:r.status,
 getStatus:Number(r.status)===1?'Public':'Draft',is_approve:r.is_approve,is_delete:r.is_delete,created_at:r.created_at,updated_at:r.updated_at
};}
const productFieldSql=`p.product_id AS id,p.title,p.slug,p.code,p.article_number,p.category,ca.name AS category_name,
 p.sub_category,sc.name AS subcategory_name,p.item_category_id,ic.name AS item_category_name,
 p.item_subcategory_id,isc.name AS item_subcategory_name,p.item_id,it.name AS item_name,
 p.keyword_id,kw.name AS keyword_name,p.company_id,ci.organization_name AS company_name,
 ci.organization_slug AS company_slug,p.file_id,img.file AS file_name,
 p.status,p.is_approve,p.is_delete,p.created_at,p.updated_at`;
export async function serverSide(req:NextRequest){
 const p=q(req);const page=pos(p.get('page')||'1'),limit=pos(p.get('limit')||'10');
 if(!page||!limit||limit>100||page>1000000)return invalid('Invalid pagination');
 if(p.has('getDeleted')&&!['true','false'].includes(p.get('getDeleted')??''))return invalid('Invalid getDeleted');
 const conditions=['p.is_delete=?'],values:V[]=[p.get('getDeleted')==='true'?1:0];
 for(const [key,col] of [['user_id','p.user_id'],['category','p.category'],['sub_category','p.sub_category'],
  ['item_category_id','p.item_category_id'],['item_subcategory_id','p.item_subcategory_id'],['item_id','p.item_id'],
  ['company','p.company_id'],['product_status','p.status'],['is_approve','p.is_approve']] as const){
  if(!whereEq(p,col,key,conditions,values))return invalid(`Invalid ${key}`);
 }
 if(!addSpan(p,conditions,values,'p.created_at'))return invalid('Invalid dateRange');
 const joins=categoryJoins;const base=conditions.join(' AND ');
 const text=p.get('search')??'';if(text.length>200)return invalid('Invalid search');
 const searchParts=p.get('viewType')==='products'?['p.title','ca.name']:
 ['p.title','p.article_number','ca.name','sc.name','ci.organization_name'];
 if(text.trim()){
  conditions.push('('+searchParts.map(x=>`${x} LIKE ? ESCAPE '!'`).join(' OR ')+')');
  for(const _ of searchParts)values.push(like(text.trim()));
 }
 const sorts:Record<string,string>={id:'p.product_id',title:'p.title',article_number:'p.article_number',created_at:'p.created_at',updated_at:'p.updated_at',category_name:'ca.name',subcategory_name:'sc.name',company_name:'ci.organization_name',company_slug:'ci.organization_slug'};
 const key=p.get('sortBy')||'id',sort=(p.get('sort')||'DESC').toUpperCase();
 const sortBy=sorts[key]||'p.product_id',direction=sort==='ASC'?'ASC':'DESC';
 const pool=db();if(!pool)return unavailable();
 try{
  const [total,filtered,data]=await Promise.all([
   rows(pool,`SELECT COUNT(*) AS n ${joins} WHERE ${base}`,values.slice(0,values.length-(text.trim()?searchParts.length:0))),
   rows(pool,`SELECT COUNT(*) AS n ${joins} WHERE ${conditions.join(' AND ')}`,values),
   rows(pool,`SELECT ${productFieldSql} ${joins} WHERE ${conditions.join(' AND ')} ORDER BY ${sortBy} ${direction},p.product_id DESC LIMIT ? OFFSET ?`,[...values,limit,(page-1)*limit])]);
  return json({data:data.map(prodMap),totalRecords:Number(total[0]?.n||0),filteredRecords:Number(filtered[0]?.n||0)});
 }catch{return fail();}
}
export async function byId(req:NextRequest,raw:string){
 const ident=cap(raw,160);if(!ident||!/^[a-zA-Z0-9_-]+$/.test(ident))return invalid('Invalid product identifier');
 const pool=db();if(!pool)return unavailable();
 try{
  const numeric=pos(ident);const found=await rows(pool,`SELECT p.*,p.product_id AS id FROM products p WHERE ${numeric?'p.product_id':'p.slug'}=? LIMIT 1`,[numeric||ident]);
  if(!found.length)return json({message:'Product not found'},404);
  const product=found[0];const ids=groupIds(String(product.file_ids||''));
  if(ids===null)return json({message:'Invalid product image association'},409);
  const images=ids.length?await rows(pool,`SELECT upload_image_id AS id,file FROM upload_images WHERE upload_image_id IN (${ids.map(()=>'?').join(',')})`,ids):[];
  const keyed=new Map(images.map(r=>[Number(r.id),r]));const ordered=ids.map(i=>keyed.get(i)).filter((r):r is R=>Boolean(r)).map(r=>({id:r.id,file:r.file}));
  const main=ordered.find(x=>Number(x.id)===Number(product.file_id));
  const {product_id:ignored,...safe}=product;void ignored;
  return json({...safe,file_name:main?.file??null,images:ordered});
 }catch{return fail();}
}
export async function hierarchy(_req:NextRequest,type:string,raw:string){
 const id=pos(raw);if(!id)return invalid('Invalid item_id');
 const types:Record<string,{table:string;col:string;fields:string}>={
  category:{table:'categories',col:'category_id',fields:'category_id AS id'},
  subcategory:{table:'sub_categories',col:'sub_category_id',fields:'category_id,sub_category_id AS id'},
  item_category:{table:'item_category',col:'item_category_id',fields:'category_id,subcategory_id,item_category_id AS id'},
  item_subcategory:{table:'item_subcategory',col:'item_subcategory_id',fields:'category_id,subcategory_id,item_category_id,item_subcategory_id AS id'},
  item:{table:'items',col:'item_id',fields:'category_id,subcategory_id,item_category_id,item_sub_category_id,item_id AS id'}
 };
 const choice=types[type];if(!choice)return json({message:'Invalid type or not found'},404);
 const pool=db();if(!pool)return unavailable();
 try{
  const list=await rows(pool,`SELECT ${choice.fields} FROM ${choice.table} WHERE ${choice.col}=? LIMIT 1`,[id]);
  if(!list.length)return json({message:'Invalid type or not found'},404);
  const x=list[0];return json({category_id:type==='category'?x.id:x.category_id??'',sub_category_id:type==='subcategory'?x.id:x.subcategory_id??'',item_category_id:type==='item_category'?x.id:x.item_category_id??'',item_subcategory_id:type==='item_subcategory'?x.id:x.item_sub_category_id??'',item_id:type==='item'?x.id:''});
 }catch{return fail();}
}
export async function filteredCompanies(req:NextRequest){
 const p=q(req);const conditions=['ci.is_delete=0'],values:V[]=[];
 for(const key of ['organization_name','company_location','contact_person','brief_company','company_phone','company_website','company_email']){
  const v=p.get(key);if(v){if(v.length>200)return invalid('Invalid filter');conditions.push(`ci.${key} LIKE ? ESCAPE '!'`);values.push(like(v));}
 }
 for(const key of ['core_activity','activity']){if(!whereEq(p,`ci.${key}`,key,conditions,values))return invalid('Invalid '+key);}
 if(!addSpan(p,conditions,values,'ci.created_at'))return invalid('Invalid dateRange');
 const pool=db();if(!pool)return unavailable();
 try{
  const companyRows=await rows(pool,`SELECT ci.company_id AS id,ci.organization_name,ci.company_location,ci.contact_person,ci.brief_company,
  co.name AS coreactivity_name,ac.name AS activity_name,ci.created_at
  FROM company_info ci LEFT JOIN core_activities co ON co.core_activity_id=CAST(ci.core_activity AS UNSIGNED)
  LEFT JOIN activities ac ON ac.activity_id=CAST(ci.activity AS UNSIGNED)
  WHERE ${conditions.join(' AND ')} ORDER BY ci.company_id DESC`,values);
  return json(companyRows.map(x=>({...x,coreactivity_name:x.coreactivity_name||'NA',activity_name:x.activity_name||'NA'})));
 }catch{return fail();}
}
export async function suggestions(req:NextRequest){
 const p=q(req),search=(p.get('search')||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
 const empty={success:true,matched_keyword:null,matched_item_category_id:null,matched_item_category_ids:[],matched_keywords:[],data:[]};
 if(search.length<2)return json(empty);
 if(search.length>180)return invalid('Invalid search');
 const limitValue=Number(p.get('limit')||8),limit=Number.isFinite(limitValue)?Math.max(1,Math.min(Math.trunc(limitValue),8)):8;
 const keywordIds=groupIds(p.get('keyword_ids'));if(keywordIds===null)return invalid('Invalid keyword_ids');
 const pool=db();if(!pool)return unavailable();
 try{
  const base=`FROM product_keywords pk INNER JOIN item_subcategory isc ON isc.item_subcategory_id=pk.item_subcategory_id AND isc.status=1 AND isc.is_delete=0 WHERE pk.status=1`;
  let selected:R[]=[];
  if(keywordIds?.length){
   const hits=await rows(pool,`SELECT pk.product_keyword_id AS id,pk.name,pk.item_subcategory_id,isc.item_category_id ${base} AND pk.product_keyword_id IN (${keywordIds.map(()=>'?').join(',')})`,keywordIds);
   const map=new Map(hits.map(x=>[Number(x.id),x]));selected=keywordIds.map(i=>map.get(i)).filter((r):r is R=>Boolean(r));
  }
  if(!selected.length){
   const parts=['pk.name LIKE ?'];const values:V[]=[like(search)];
   for(const [key,column] of [['category','isc.category_id'],['sub_category','isc.subcategory_id'],['item_category_id','isc.item_category_id'],['item_subcategory_id','isc.item_subcategory_id']] as const){
    if(!whereEq(p,column,key,parts,values))return invalid('Invalid '+key);
   }
   selected=await rows(pool,`SELECT pk.product_keyword_id AS id,pk.name,pk.item_subcategory_id,isc.item_category_id ${base} AND ${parts.join(' AND ')} ORDER BY (LOWER(pk.name)=?) DESC, (LOWER(pk.name) LIKE ?) DESC,pk.product_keyword_id DESC LIMIT 8`,[...values,search,search.replace(/[!%_]/g,c=>'!'+c)+'%']);
  }
  const match=selected.find(x=>String(x.name).toLowerCase()===search)||selected.find(x=>String(x.name).toLowerCase().startsWith(search))||selected[0];
  if(!match)return json(empty);
  const itemCategories=[...new Set(selected.map(x=>Number(x.item_category_id)).filter(x=>Number.isSafeInteger(x)&&x>0))];
  if(!itemCategories.length)return json(empty);
  const where=['p.is_delete=0','p.is_approve=1','p.status=1','p.item_subcategory_id IS NOT NULL',`p.item_category_id IN (${itemCategories.map(()=>'?').join(',')})`];
  const values:V[]=[...itemCategories];
  for(const [key,col] of [['category','p.category'],['sub_category','p.sub_category'],['item_id','p.item_id'],['company_id','p.company_id'],['user_state','u.state']] as const){
   const ids=groupIds(p.get(key));if(ids===null)return invalid('Invalid '+key);if(ids.length){where.push(`${col} IN (${ids.map(()=>'?').join(',')})`);values.push(...ids);}
  }
  const result=await rows(pool,`SELECT isc.item_subcategory_id AS id,isc.name,isc.category_id,ca.name AS category_name,
   isc.subcategory_id,sc.name AS subcategory_name,isc.item_category_id,ic.name AS item_category_name,COUNT(*) AS product_count
   FROM products p INNER JOIN item_subcategory isc ON isc.item_subcategory_id=p.item_subcategory_id AND isc.status=1 AND isc.is_delete=0
   LEFT JOIN users u ON u.user_id=p.user_id LEFT JOIN categories ca ON ca.category_id=isc.category_id
   LEFT JOIN sub_categories sc ON sc.sub_category_id=isc.subcategory_id
   LEFT JOIN item_category ic ON ic.item_category_id=isc.item_category_id
   WHERE ${where.join(' AND ')} GROUP BY isc.item_subcategory_id,isc.name,isc.category_id,ca.name,isc.subcategory_id,sc.name,isc.item_category_id,ic.name
   ORDER BY product_count DESC,isc.name ASC LIMIT ?`,[...values,limit]);
  return json({success:true,matched_keyword:{id:match.id,name:match.name,item_subcategory_id:match.item_subcategory_id},
   matched_item_category_id:itemCategories[0],matched_item_category_ids:itemCategories,
   matched_keywords:selected.map(x=>({id:x.id,name:x.name,item_subcategory_id:x.item_subcategory_id,item_category_id:x.item_category_id})),
   data:result.map(x=>({...x,product_count:Number(x.product_count||0)}))});
 }catch{return json({success:false,message:'Server error',data:[]},500);}
}
export async function keywordSync(req:NextRequest){
 const denied=qaGuard(req,true);if(denied)return denied;
 const pool=db();if(!pool)return unavailable();const conn=await pool.getConnection();
 try{
  await conn.beginTransaction();
  const list=await rows(conn,'SELECT product_id AS id,title,item_subcategory_id FROM products WHERE is_delete=0 AND item_subcategory_id IS NOT NULL AND title IS NOT NULL ORDER BY product_id FOR UPDATE');
  let created=0,updated=0,skipped=0;
  for(const item of list){
   const title=String(item.title??'').trim(),sid=pos(item.item_subcategory_id);
   if(!title||!sid){skipped++;continue;}
   const found=await rows(conn,'SELECT product_keyword_id AS id,status FROM product_keywords WHERE name=? AND item_subcategory_id=? LIMIT 1 FOR UPDATE',[title,sid]);
   if(found.length){if(Number(found[0].status)===1){skipped++;continue;}await write(conn,'UPDATE product_keywords SET status=1,updated_at=NOW() WHERE product_keyword_id=?',[Number(found[0].id)]);updated++;}
   else{await write(conn,'INSERT INTO product_keywords (name,item_subcategory_id,status,is_main,created_at,updated_at) VALUES (?,?,1,0,NOW(),NOW())',[title,sid]);created++;}
  }
  await conn.commit();return json({success:true,message:'Product keywords sync completed',totals:{scanned:list.length,created,updated,skipped}});
 }catch{await conn.rollback();return json({success:false,message:'Server error'},500);}finally{conn.release();}
}
export async function bulkDelete(req:NextRequest){
 const denied=qaGuard(req);if(denied)return denied;
 const b=await body(req);const raw=b?.ids;
 if(!Array.isArray(raw)||!raw.length||raw.length>100)return invalid('Please provide an array of IDs to update.');
 const ids=raw.map(pos);if(ids.some(x=>x===null))return invalid('Invalid IDs');
 const unique=[...new Set(ids as number[])];const pool=db();if(!pool)return unavailable();const conn=await pool.getConnection();
 try{
  await conn.beginTransaction();const active=await rows(conn,`SELECT product_id AS id FROM products WHERE product_id IN (${unique.map(()=>'?').join(',')}) AND is_delete=0 FOR UPDATE`,unique);
  if(!active.length){await conn.rollback();return json({message:'No product found with the given IDs.'},404);}
  await write(conn,`UPDATE products SET is_delete=1,updated_at=NOW() WHERE product_id IN (${unique.map(()=>'?').join(',')})`,unique);
  await conn.commit();return json({message:`${active.length} product marked as deleted.`});
 }catch{await conn.rollback();return fail();}finally{conn.release();}
}
export async function companyReview(req:NextRequest){
 const denied=reviewQaGuard(req);if(denied)return denied;
 let actor;try{actor=await ownBearer(req);}catch{return json({message:'Authentication temporarily unavailable'},503);}
 if(!actor)return json({message:'Please sign in again.'},401);
 const b=await body(req),review=one(b?.review,20000),rating=Number(b?.rating),company=pos(b?.company_id),user=pos(b?.user_id),product=nil(b?.product_id)?null:pos(b?.product_id);
 if(!review)return json({success:0,message:'Review is required.'},400);
 if(!Number.isInteger(rating)||rating<1||rating>5)return json({success:0,message:'Rating must be between 1 and 5.'},400);
 if(!company||!user||(product===null&&!nil(b?.product_id)))return invalid('Invalid company_id/user_id/product_id');
 if(user!==actor.id)return json({message:'Review account does not match signed-in user'},403);
 const pool=db();if(!pool)return unavailable();const conn=await pool.getConnection();
 try{
  await conn.beginTransaction();
  const [validCompany,validUser]=await Promise.all([
   rows(conn,'SELECT company_id FROM company_info WHERE company_id=? LIMIT 1',[company]),
   rows(conn,'SELECT user_id FROM users WHERE user_id=? LIMIT 1',[user])]);
  if(!validCompany.length||!validUser.length){await conn.rollback();return invalid('Invalid reviewer or company');}
  const out=await write(conn,'INSERT INTO review_ratings (uuid,company_id,product_id,user_id,rating,review,created_at,updated_at) VALUES (?,?,?,?,?,?,NOW(),NOW())',[randomUUID(),company,product,user,rating,review]);
  await conn.commit();return json({success:1,message:'Review submitted successfully.',id:out.insertId});
 }catch{await conn.rollback();return json({success:0,message:'Server error while submitting review.'},500);}finally{conn.release();}
}
const editColumns=['user_id','title','code','article_number','category','sub_category','is_gold','is_featured','is_recommended','best_product','status','application','short_description','description','item_category_id','item_subcategory_id','item_id','keyword_id'] as const;
const numericColumns=new Set(['user_id','category','sub_category','is_gold','is_featured','is_recommended','best_product','status','item_category_id','item_subcategory_id','item_id','keyword_id']);
function productRow(r:R){const {product_id:ignored,...rest}=r;void ignored;return rest;}
export async function update(req:NextRequest,raw:string){
 const denied=qaGuard(req);if(denied)return denied;
 const id=pos(raw);if(!id)return invalid('Invalid product id');
 const b=await body(req);if(!b)return invalid('Invalid JSON body');
 if(Object.keys(b).some(k=>!(editColumns as readonly string[]).includes(k)))return invalid('Unsupported product update field');
 const changes:string[]=[],values:V[]=[];
 for(const k of editColumns){if(!(k in b))continue;const v=b[k];
  if(v===null){if(['title','user_id','category','short_description','status'].includes(k))return invalid('Invalid '+k);changes.push(k+'=NULL');continue;}
  if(numericColumns.has(k)){
   if(['is_gold','is_featured','is_recommended','best_product','status'].includes(k)){
    if(flag(v)===null)return invalid('Invalid '+k);values.push(v as number);
   }else{const n=pos(v);if(n===null)return invalid('Invalid '+k);values.push(n);}
  }else{if(typeof v!=='string'||v.length>20000||(['title','short_description'].includes(k)&&!v.trim()))return invalid('Invalid '+k);values.push(v);}
  changes.push(k+'=?');
 }
 if(!changes.length)return invalid('No fields to update');
 const pool=db();if(!pool)return unavailable();const conn=await pool.getConnection();
 try{
  await conn.beginTransaction();const found=await rows(conn,'SELECT product_id AS id,title,slug FROM products WHERE product_id=? FOR UPDATE',[id]);
  if(!found.length){await conn.rollback();return json({message:'Product not found'},404);}
  if(b.title&&b.title!==found[0].title){
   const slug=String(b.title).toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g,'').trim().replace(/[\s-]+/g,'-').slice(0,180);
   if(!slug){await conn.rollback();return invalid('Invalid title');}
   let unique=slug;let counter=2;
   while((await rows(conn,'SELECT product_id FROM products WHERE slug=? AND product_id<>? LIMIT 1',[unique,id])).length){unique=`${slug}-${counter++}`;if(counter>500){await conn.rollback();return json({message:'Unable to generate unique slug'},409);}}
   changes.push('slug=?');values.push(unique);
  }
  await write(conn,`UPDATE products SET ${changes.join(',')},updated_at=NOW() WHERE product_id=?`,[...values,id]);
  const [product]=await rows(conn,'SELECT p.*,p.product_id AS id FROM products p WHERE p.product_id=?',[id]);
  await conn.commit();return json({message:'Product updated successfully',product:productRow(product)});
 }catch{await conn.rollback();return fail();}finally{conn.release();}
}
/** Exact hard delete only for QA-owned image files. Staging renames are reverted on DB rollback.
 * Cross-filesystem crashes are not atomic; never operate on a production upload root.
 */
export async function hardDelete(req:NextRequest,raw:string){
 const denied=qaGuard(req);if(denied)return denied;
 const id=pos(raw);if(!id)return invalid('Invalid product id');
 const pool=db();if(!pool)return unavailable();
 const conn=await pool.getConnection();
 const staged:{from:string;to:string}[]=[];let committed=false;
 try{
  await conn.beginTransaction();
  const found=await rows(conn,'SELECT product_id,file_id,file_ids FROM products WHERE product_id=? FOR UPDATE',[id]);
  if(!found.length){await conn.rollback();return json({message:'Product not found'},404);}
  const images=groupIds(String(found[0].file_ids??''));
  if(images===null){await conn.rollback();return json({message:'Invalid product image association'},409);}
  const main=pos(found[0].file_id),all=[...new Set([...(main?[main]:[]),...images])];
  if(all.length){
   const owned=await rows(conn,`SELECT upload_image_id AS id,file FROM upload_images WHERE upload_image_id IN (${all.map(()=>'?').join(',')}) FOR UPDATE`,all);
   // Verify no other product refers to these files (main-image or file_ids CSV).
   const sql=`SELECT product_id FROM products WHERE product_id<>? AND (file_id IN (${all.map(()=>'?').join(',')}) OR ${all.map(()=>"FIND_IN_SET(?,file_ids)>0").join(' OR ')}) LIMIT 1`;
   const shared=await rows(conn,sql,[id,...all,...all]);
   if(shared.length){await conn.rollback();return json({message:'Product images shared by another product'},409);}
   for(const [table,column] of productImageReferences){
    const other=await rows(conn,`SELECT 1 AS used FROM ${table} WHERE ${column} IN (${all.map(()=>'?').join(',')}) LIMIT 1`,all);
    if(other.length){await conn.rollback();return json({message:'Image is referenced elsewhere'},409);}
   }
   const rootInput=(process.env.BULK188_QA_UPLOAD_ROOT??'').trim();
   const root=resolve(rootInput||'.');
   if(!isAbsolute(rootInput)||!/(^|[\\/])(qa|test|sandbox)([\\/]|$)/i.test(root)||root===resolve('.')||root===resolve('/')||root.length<12){
    await conn.rollback();return json({message:'Isolated QA upload storage required'},403);
   }
   for(const item of owned){
    const file=one(item.file,1000);if(!file){await conn.rollback();return json({message:'Invalid stored image path'},409);}
    const absolute=isAbsolute(file)?resolve(file):resolve(root,file);
    const rel=relative(root,absolute);
    if(!rel||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel)){
     await conn.rollback();return json({message:'Image path outside QA storage'},409);
    }
    try{
     const metadata=await lstat(absolute);
     if(!metadata.isFile()||metadata.isSymbolicLink()){
      await conn.rollback();return json({message:'Non-regular image file'},409);
     }
     // Randomized quarantine path within the same directory, enabling restoration after a DB error.
     const to=resolve(dirname(absolute),'.qa-deleting-'+randomUUID());
     await rename(absolute,to);staged.push({from:absolute,to});
    }catch(err){
     if((err as NodeJS.ErrnoException).code!=='ENOENT')throw err;
    }
   }
   await write(conn,'DELETE FROM products WHERE product_id=?',[id]);
   await write(conn,`DELETE FROM upload_images WHERE upload_image_id IN (${all.map(()=>'?').join(',')})`,all);
  }else await write(conn,'DELETE FROM products WHERE product_id=?',[id]);
  await conn.commit();committed=true;
  for(const f of staged){try{await unlink(f.to);}catch{ /* QA quarantine retained for cleanup rather than false DB rollback */ }}
  return json({message:'Product deleted successfully'});
 }catch{
  if(!committed){try{await conn.rollback();}catch{/* connection may have failed */}
   for(const f of staged.reverse()){try{await rename(f.to,f.from);}catch{/* alert via server logs */}}
  }
  return fail();
 }finally{conn.release();}
}
