/** BULK185: native Dashboard APIs, migrated from userDashbordController.js.
 * The public read contract is preserved, while personally-scoped calls require a
 * verified bearer token. Mutations are transactionally limited to a loopback QA DB.
 * The legacy company_info.sub_category lookup falls back to product relations only
 * if that legacy database column is absent (model does not declare the column).
 */
import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import 'server-only';
import {randomUUID} from 'node:crypto';
import type {NextRequest} from 'next/server';
import type {RowDataPacket,PoolConnection,ResultSetHeader} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {ownBearer,reply,id as positiveId,body as readBody} from '@/lib/localBulk183UsersCore';

type R=RowDataPacket;
type SqlArg=string|number|null;
type ReadName='get-itemtype'|'get-item-subcategory'|'get-products'|'get-seller-company';
type WriteName='store-buyer-interest'|'store-item-subcategory';

function qaGate(req:NextRequest):Response|null{
 if(productionWritesEnabled())return productionPublicWriteGate(req);

 const host=(process.env.DB_HOST??'').trim().toLowerCase();
 const dbName=(process.env.DB_NAME??'').trim();
 if(process.env.NODE_ENV==='production'||process.env.BULK185_WRITES_ENABLED!=='1'||
    !dbName||process.env.BULK185_QA_DB_ACK!==dbName||
    !/(?:^|[_-])(qa|test|sandbox)(?:[_-]|$)/i.test(dbName)||
    !['localhost','127.0.0.1','::1'].includes(host))
  return reply({message:'BULK185 writes disabled outside acknowledged isolated QA database'},403);
 const origin=req.headers.get('origin');
 if(!origin||origin!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')
  return reply({message:'Same-origin request required'},403);
 return null;
}
function n(value:unknown):number|null{return positiveId(value);}
function suppliedUser(req:NextRequest):number|null{return n(new URL(req.url).searchParams.get('userId'));}
function uniqueIds(raw:unknown,allowEmpty=false,max=500):number[]|null{
 if(!Array.isArray(raw)||raw.length>max)return null;
 const values=raw.map(n);
 if(values.some(x=>x===null))return null;
 const dedup=[...new Set(values as number[])];
 return !allowEmpty&&dedup.length===0?null:dedup;
}
const failDb=()=>reply({message:'Local database is not configured'},503);
const badUser=()=>reply({status:false,message:'userId is required'},400);
const safeRecord=(row:R):Record<string,unknown>=>{const obj:Record<string,unknown>={};for(const [k,v] of Object.entries(row))if(k!=='constructor')obj[k]=v;return obj;};
const itemCategoryCols=`item_category_id AS id,uuid,name,slug,file_id,category_id,subcategory_id,status,is_delete,created_at,updated_at`;
const itemSubcategoryCols=`item_subcategory_id AS id,uuid,name,slug,file_id,item_category_id,category_id,subcategory_id,status,is_delete,created_at,updated_at`;

async function rows(sql:string,args:SqlArg[]=[]):Promise<R[]>{
 const db=localAccountDatabase();if(!db)throw Error('DB_NOT_CONFIGURED');
 const [result]=await db.execute<R[]>(sql,args);return result;
}
async function items(req:NextRequest,action:ReadName,uid:number):Promise<Response>{
 if(action==='get-itemtype'){
  const [categories,groups,itemCategories,selected]=await Promise.all([
   rows('SELECT category_id AS id,name FROM categories WHERE status=1 AND is_delete=0 ORDER BY category_id ASC'),
   rows('SELECT sub_category_id AS id,name,category FROM sub_categories WHERE status=1 AND is_delete=0 ORDER BY sub_category_id ASC'),
   rows(`SELECT ${itemCategoryCols} FROM item_category WHERE status=1 ORDER BY item_category_id ASC`),
   rows(`SELECT DISTINCT isc.item_subcategory_id AS id,isc.item_category_id FROM item_subcategory isc
       INNER JOIN buyer_sourcing_interests bsi ON bsi.item_subcategory_id=isc.item_subcategory_id
       WHERE bsi.user_id=?`,[uid]),
  ]);
  const counts=new Map<number,number>();
  for(const sub of selected){const key=Number(sub.item_category_id);counts.set(key,(counts.get(key)??0)+1);}
  const withCounts:Record<string,unknown>[]=itemCategories.map(c=>({...safeRecord(c),count:counts.get(Number(c.id))??0}));
  const data=categories.map(c=>{
   const children=groups.filter(g=>Number(g.category)===Number(c.id)).map(g=>({
    ...safeRecord(g),categories:withCounts.filter(ic=>Number(ic.subcategory_id)===Number(g.id))
   })).filter(g=>g.categories.length>0);
   return {...safeRecord(c),groups:children};
  }).filter(c=>c.groups.length>0);
  return reply({categories:data});
 }
 if(action==='get-item-subcategory'){
  const catValue=new URL(req.url).searchParams.get('categoryId');
  if(!catValue||!n(catValue))return reply({error:'categoryId & userId required'},400);
  const categoryId=n(catValue)!;
  const [categories,interests]=await Promise.all([
   rows(`SELECT ${itemSubcategoryCols} FROM item_subcategory WHERE status=1 AND item_category_id=? ORDER BY item_subcategory_id ASC`,[categoryId]),
   rows('SELECT item_subcategory_id FROM buyer_sourcing_interests WHERE user_id=?',[uid]),
  ]);
  const selected=new Set(interests.map(v=>Number(v.item_subcategory_id)));
  const subcategories=categories.map(c=>({...safeRecord(c),checked:selected.has(Number(c.id))}));
  return reply({subcategories,checkedCount:subcategories.filter(c=>c.checked).length});
 }
 const interests=await rows('SELECT item_category_id,item_subcategory_id FROM buyer_sourcing_interests WHERE user_id=?',[uid]);
 if(interests.length===0)return reply({status:true,message:'No sourcing interests found',data:[]});
 if(action==='get-products'){
  // Legacy Sequelize treats each IN list independently, not as paired keys.
  const cat=[...new Set(interests.map(v=>Number(v.item_category_id)).filter(Number.isSafeInteger))];
  const sub=[...new Set(interests.map(v=>Number(v.item_subcategory_id)).filter(v=>Number.isSafeInteger(v)&&v>0))];
  if(cat.length===0||sub.length===0)return reply({status:true,message:'Products fetched successfully',data:[]});
  if(cat.length>500||sub.length>500)return reply({status:false,message:'Too many sourcing interests'},413);
  const found=await rows(`SELECT p.*,im.file AS _image_file FROM products p
    LEFT JOIN upload_images im ON im.upload_image_id=p.file_id
    WHERE p.item_category_id IN (${cat.map(()=>'?').join(',')})
      AND p.item_subcategory_id IN (${sub.map(()=>'?').join(',')})
      AND p.status=1 AND p.is_approve=1 AND p.is_delete=0 ORDER BY RAND() LIMIT 10`,[...cat,...sub]);
  return reply({status:true,message:'Products fetched successfully',data:found.map(p=>{
   const obj=safeRecord(p),file=obj._image_file;
   delete obj._image_file;obj.id=obj.product_id;delete obj.product_id;
   obj.file=file===null||file===undefined?null:{file};return obj;
  })});
 }
 // get-seller-company: legacy code attempts a company_info.sub_category LIKE filter,
 // although the supplied CompanyInfo model has no such declared column.
 const subRows=await rows(`SELECT DISTINCT isc.subcategory_id AS id FROM item_subcategory isc
    INNER JOIN buyer_sourcing_interests bsi ON bsi.item_subcategory_id=isc.item_subcategory_id WHERE bsi.user_id=?`,[uid]);
 const mapped=[...new Set(subRows.map(v=>Number(v.id)).filter(v=>Number.isSafeInteger(v)&&v>0))];
 if(mapped.length===0)return reply({status:true,message:'No subcategories mapped',data:[]});
 if(mapped.length>500)return reply({status:false,message:'Too many sourcing interests'},413);
 const exists=await rows("SHOW COLUMNS FROM company_info LIKE 'sub_category'");
 let found:R[];
 if(exists.length){
  found=await rows(`SELECT ci.*,im.file AS _logo_file FROM company_info ci
    LEFT JOIN upload_images im ON im.upload_image_id=ci.company_logo
    WHERE (${mapped.map(()=>"ci.sub_category LIKE ?").join(' OR ')})`,mapped.map(v=>`%${v}%`));
 }else{
  // Schema-safe fallback: approved matching products link company to buyer sourcing.
  // This deviation from a broken legacy column lookup is retained for final parity review.
  found=await rows(`SELECT ci.*,im.file AS _logo_file FROM company_info ci
    LEFT JOIN upload_images im ON im.upload_image_id=ci.company_logo
    WHERE EXISTS(SELECT 1 FROM products p INNER JOIN buyer_sourcing_interests b
       ON b.item_category_id=p.item_category_id AND b.item_subcategory_id=p.item_subcategory_id
       WHERE b.user_id=? AND p.company_id=ci.company_id
       AND p.status=1 AND p.is_approve=1 AND p.is_delete=0)`,[uid]);
 }
 const ids=[...new Set(found.map(c=>Number(c.company_id)).filter(v=>Number.isSafeInteger(v)&&v>0))];
 const locations=new Map<number,{state_name:unknown;city_name:unknown}>();
 for(let i=0;i<ids.length;i+=250){const batch=ids.slice(i,i+250);
  const list=await rows(`SELECT u.company_id,st.name AS state_name,ct.name AS city_name FROM users u
     LEFT JOIN states st ON st.state_id=CAST(u.state AS UNSIGNED) LEFT JOIN cities ct ON ct.city_id=CAST(u.city AS UNSIGNED)
     WHERE u.company_id IN (${batch.map(()=>'?').join(',')}) ORDER BY u.user_id ASC`,batch);
  for(const r of list){const key=Number(r.company_id);if(!locations.has(key))locations.set(key,{state_name:r.state_name??null,city_name:r.city_name??null});}
 }
 return reply({status:true,message:'Companies fetched successfully',data:found.map(c=>{
  const obj=safeRecord(c),logo=obj._logo_file;delete obj._logo_file;
  // Never emit company remember tokens even when the legacy model exposes them.
  delete obj.remember_token;obj.id=obj.company_id;delete obj.company_id;
  obj.companyLogo=logo===null||logo===undefined?null:{file:logo};
  const loc=locations.get(Number(obj.id));obj.state_name=loc?.state_name??null;obj.city_name=loc?.city_name??null;
  return obj;
 })});
}

export async function bulk185DashboardGet(req:NextRequest,action:ReadName):Promise<Response>{
 const params=new URL(req.url).searchParams;
 const value=params.get('userId');
 if(!value)return action==='get-itemtype'?reply({error:'userId is required'},400):action==='get-item-subcategory'?reply({error:'categoryId & userId required'},400):badUser();
 const uid=suppliedUser(req);
 if(!uid)return reply({status:false,message:'Invalid userId'},400);
 if(action==='get-item-subcategory'&&!n(params.get('categoryId')))return reply({error:'categoryId & userId required'},400);
 const actor=await ownBearer(req);
 if(!actor)return reply({message:'Authentication required'},401);
 if(actor.id!==uid)return reply({message:'Cannot access another buyer dashboard'},403);
 if(Number(actor.user.is_seller)!==0)return reply({message:'Buyer account required'},403);
 if(!localAccountDatabase())return failDb();
 try{return await items(req,action,uid);}
 catch(e){console.error('BULK185 Dashboard read failed',e instanceof Error?e.message:'Unknown error');
  return reply(action==='get-itemtype'?{error:'Failed to fetch Item Category data'}:
   action==='get-item-subcategory'?{error:'Failed to fetch Item SubCategory data'}:
   {status:false,message:'Server error'},500);}
}

async function exec(c:PoolConnection,sql:string,args:SqlArg[]=[]):Promise<ResultSetHeader>{const [result]=await c.execute<ResultSetHeader>(sql,args);return result;}
async function select(c:PoolConnection,sql:string,args:SqlArg[]=[]):Promise<R[]>{const [result]=await c.execute<R[]>(sql,args);return result;}
async function transactional(fn:(c:PoolConnection)=>Promise<Response>):Promise<Response>{
 const pool=localAccountDatabase();if(!pool)return failDb();
 let c:PoolConnection|undefined;
 try{
  c=await pool.getConnection();await c.beginTransaction();
  const result=await fn(c);
  if(result.ok)await c.commit();else await c.rollback();
  return result;
 }catch(err){if(c){try{await c.rollback();}catch{}}console.error('BULK185 Dashboard mutation failed',err instanceof Error?err.message:'Unknown error');return reply({error:'Dashboard write failed'},500);}
 finally{c?.release();}
}
async function lockUser(c:PoolConnection,uid:number):Promise<boolean>{
 const found=await select(c,'SELECT user_id FROM users WHERE user_id=? AND status=1 AND is_delete=0 FOR UPDATE',[uid]);
 return found.length===1;
}
async function storeBuyerInterest(c:PoolConnection,uid:number,activity:unknown):Promise<Response>{
 if(typeof activity!=='object'||activity===null||Array.isArray(activity)||Object.keys(activity).length===0)
  return reply({error:'At least one activity is required'},400);
 const source=activity as Record<string,unknown>;
 const pairs:[number,number][]=[];
 for(const [rawCat,rawSubs] of Object.entries(source)){
  const cat=n(rawCat),subIds=uniqueIds(rawSubs,true);
  if(!cat||subIds===null)return reply({error:'Invalid activity selection'},400);
  for(const sub of subIds)pairs.push([cat,sub]);
 }
 if(pairs.length>500)return reply({error:'Too many interest selections'},413);
 if(!await lockUser(c,uid))return reply({error:'Buyer not found'},404);
 const seen=new Set<string>();
 for(const [cat,sub] of pairs){
  const key=`${cat}:${sub}`;if(seen.has(key))continue;seen.add(key);
  const valid=await select(c,`SELECT interest_sub_category_id FROM interest_sub_categories
     WHERE interest_sub_category_id=? AND interest_category_id=? AND status=1 LIMIT 1`,[sub,cat]);
  if(valid.length!==1)return reply({error:'Interest category/subcategory mismatch'},422);
 }
 await exec(c,'DELETE FROM buyerinterests WHERE buyer_id=?',[uid]);
 for(const key of seen){const [cat,sub]=key.split(':').map(Number);
  await exec(c,`INSERT INTO buyerinterests(uuid,buyer_id,core_activity_id,activity_id,created_at,updated_at)
      VALUES(?,?,?,?,NOW(),NOW())`,[randomUUID(),uid,cat,sub]);
 }
 await exec(c,'UPDATE users SET is_intrest=1,updated_at=NOW() WHERE user_id=?',[uid]);
 return reply({success:1,message:'Interest Added Successfully'});
}
async function storeItemSubcategory(c:PoolConnection,uid:number,activity:unknown):Promise<Response>{
 if(typeof activity!=='object'||activity===null||Array.isArray(activity))return reply({error:'Category and at least one subcategory are required'},400);
 const value=activity as Record<string,unknown>;
 const cat=n(value.category_id),ids=uniqueIds(value.subcategory_ids);
 if(!cat||!ids)return reply({error:'Category and at least one subcategory are required'},400);
 if(!await lockUser(c,uid))return reply({error:'Buyer not found'},404);
 const category=await select(c,'SELECT item_category_id FROM item_category WHERE item_category_id=? AND status=1 AND is_delete=0 LIMIT 1',[cat]);
 if(category.length!==1)return reply({error:'Item category not found'},404);
 const valid=await select(c,`SELECT item_subcategory_id FROM item_subcategory
    WHERE item_category_id=? AND status=1 AND is_delete=0 AND item_subcategory_id IN (${ids.map(()=>'?').join(',')})`,[cat,...ids]);
 if(valid.length!==ids.length)return reply({error:'Invalid subcategory selection'},422);
 const existing=await select(c,`SELECT item_subcategory_id FROM buyer_sourcing_interests
    WHERE user_id=? AND item_category_id=? FOR UPDATE`,[uid,cat]);
 const current=new Set(existing.map(r=>Number(r.item_subcategory_id)));
 const wanted=new Set(ids);
 const action=value.action;
 if(action==='add'){
  for(const sub of wanted)if(!current.has(sub))await exec(c,`INSERT INTO buyer_sourcing_interests
      (uuid,user_id,item_category_id,item_subcategory_id,created_at,updated_at) VALUES(?,?,?,?,NOW(),NOW())`,[randomUUID(),uid,cat,sub]);
 }else if(action==='remove'){
  await exec(c,`DELETE FROM buyer_sourcing_interests WHERE user_id=? AND item_category_id=?
     AND item_subcategory_id IN (${ids.map(()=>'?').join(',')})`,[uid,cat,...ids]);
 }else if(action===undefined||action===null||action===''){
  const toRemove=[...current].filter(v=>!wanted.has(v));
  if(toRemove.length)await exec(c,`DELETE FROM buyer_sourcing_interests WHERE user_id=? AND item_category_id=?
     AND item_subcategory_id IN (${toRemove.map(()=>'?').join(',')})`,[uid,cat,...toRemove]);
  for(const sub of wanted)if(!current.has(sub))await exec(c,`INSERT INTO buyer_sourcing_interests
      (uuid,user_id,item_category_id,item_subcategory_id,created_at,updated_at) VALUES(?,?,?,?,NOW(),NOW())`,[randomUUID(),uid,cat,sub]);
 }else return reply({error:'Invalid action'},400);
 await exec(c,'UPDATE users SET is_intrest=1,updated_at=NOW() WHERE user_id=?',[uid]);
 return reply({success:true,message:'Buyer sourcing interests updated successfully'});
}
export async function bulk185DashboardPost(req:NextRequest,action:WriteName):Promise<Response>{
 const gate=qaGate(req);if(gate)return gate;
 const b=await readBody(req);
 if(!b)return reply({error:'Valid JSON body required'},400);
 const uid=n(b.userId);
 if(!uid)return reply({error:'User ID is required'},401);
 const actor=await ownBearer(req);
 if(!actor)return reply({message:'Authentication required'},401);
 if(actor.id!==uid)return reply({message:'Cannot modify another buyer interests'},403);
 if(Number(actor.user.is_seller)!==0)return reply({message:'Buyer account required'},403);
 return transactional(c=>action==='store-buyer-interest'?storeBuyerInterest(c,uid,b.activity):storeItemSubcategory(c,uid,b.activity));
}
