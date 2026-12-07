import {productionWritesEnabled, productionAdminWriteGate, productionPublicWriteGate} from '@/lib/sourceindiaProductionWrites';
import 'server-only';
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
const out=(x:unknown,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store'}});
const num=(s:unknown)=>typeof s==='string'&&/^[1-9][0-9]{0,14}$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):null;
async function query(sql:string,p:(number|string)[]=[]){const db=localAccountDatabase();if(!db)throw Error('DB_OFF');const [r]=await db.execute<RowDataPacket[]>(sql,p);return r;}
const base=`SELECT s.item_subcategory_id AS id,s.*,c.name AS category_name,sc.name AS subcategory_name,ic.name AS itemcategory_name FROM item_subcategory s LEFT JOIN categories c ON c.category_id=s.category_id LEFT JOIN sub_categories sc ON sc.sub_category_id=s.subcategory_id LEFT JOIN item_category ic ON ic.item_category_id=s.item_category_id`;
const mapped=(r:RowDataPacket)=>({...r,getStatus:Number(r.status)===1?'Active':'Inactive'});
export async function get(req:NextRequest,kind:string,params:string[]=[]){try{
 if(kind==='all')return out({message:'Original Express GET /all performs keyword synchronization writes; blocked pending safe parity.'},501);
 if(kind==='count')return out({total:Number((await query('SELECT COUNT(*) AS n FROM item_subcategory'))[0]?.n??0)});
 if(kind==='by-subcategory'){
  const x=num(params[0]);if(!x)return out({message:'Invalid item_subcategory_id'},400);
  const kws=await query('SELECT product_keyword_id AS id,name,status,is_main,created_at,updated_at FROM product_keywords WHERE item_subcategory_id=? ORDER BY product_keyword_id',[x]);
  const used=Number((await query('SELECT COUNT(*) AS n FROM products WHERE item_subcategory_id=?',[x]))[0]?.n??0)>0;
  const u=await query('SELECT DISTINCT keyword_id FROM products WHERE item_subcategory_id=? AND keyword_id IS NOT NULL',[x]);const ids=new Set(u.map(r=>Number(r.keyword_id)));
  return out(kws.map(k=>({...k,is_used:used||ids.has(Number(k.id))})));
 }
 if(kind==='hierarchy'||kind==='hierarchy-all'){
  const ids=params.map(num);if(ids.some(x=>x===null))return out({error:'Both category_id, subcategory_id, item_category_id are required.'},400);
  const where=' WHERE s.category_id=? AND s.subcategory_id=? AND s.item_category_id=?'+(kind==='hierarchy'?' AND s.status=1 AND c.status=1 AND c.is_delete=0 AND sc.status=1 AND sc.is_delete=0 AND ic.status=1':'');
  const found=await query(base+where+' ORDER BY s.item_subcategory_id ASC',ids as number[]);return found.length?out(found.map(mapped)):out({message:'No item sub categories found for the given category, subcategory, itemcategory.'},404);
 }
 if(kind==='product-graph'||kind==='sourcing-graph'){
  const cats=await query('SELECT item_subcategory_id AS id,name FROM item_subcategory WHERE status=1 ORDER BY item_subcategory_id');
  const x=kind==='product-graph'?await query('SELECT item_subcategory_id,is_approve,COUNT(product_id) AS n FROM products WHERE is_delete=0 GROUP BY item_subcategory_id,is_approve'):await query('SELECT item_subcategory_id,COUNT(DISTINCT user_id) AS n FROM buyer_sourcing_interests GROUP BY item_subcategory_id');
  const count=(c:RowDataPacket,approved?:boolean)=>x.filter(v=>Number(v.item_subcategory_id)===Number(c.id)&&(approved===undefined||(approved?Number(v.is_approve)===1:Number(v.is_approve)!==1))).reduce((n,v)=>n+Number(v.n),0);
  return out({labels:cats.map(c=>c.name),datasets:kind==='product-graph'?[{label:'Approved',backgroundColor:'#4CAF50',data:cats.map(c=>count(c,true))},{label:'Unapproved',backgroundColor:'#FF5722',data:cats.map(c=>count(c,false))}]:[{label:'Sourcing Interests',backgroundColor:'#0d6efd',data:cats.map(c=>count(c))}]});
 }
 if(kind==='server'){
  const q=req.nextUrl.searchParams;const p=Number(q.get('page')??1),l=Number(q.get('limit')??10);if(!Number.isInteger(p)||p<1||!Number.isInteger(l)||l<1||l>100)return out({message:'Invalid pagination'},400);
  const sorting:Record<string,string>={id:'s.item_subcategory_id',name:'s.name',created_at:'s.created_at',updated_at:'s.updated_at',itemcategory_name:'ic.name'};
  const field=sorting[q.get('sortBy')??'id']??sorting.id;const dir=q.get('sort')==='ASC'?'ASC':'DESC';const term=(q.get('search')??'').slice(0,200);
  const where='s.is_delete=0'+(term?' AND (s.name LIKE ? OR ic.name LIKE ?)':'');const args=term?['%'+term+'%','%'+term+'%']:[];
  const total=await query('SELECT COUNT(*) AS n FROM item_subcategory WHERE is_delete=0');
  const filt=await query('SELECT COUNT(*) AS n FROM item_subcategory s LEFT JOIN item_category ic ON ic.item_category_id=s.item_category_id WHERE '+where,args);
  const data=await query(`SELECT s.item_subcategory_id AS id,s.name,s.status,s.created_at,s.updated_at,ic.name AS itemcategory_name FROM item_subcategory s LEFT JOIN item_category ic ON ic.item_category_id=s.item_category_id WHERE ${where} ORDER BY ${field} ${dir} LIMIT ? OFFSET ?`,[...args,l,(p-1)*l]);
  return out({data:data.map(r=>({...r,is_parent:true,item_subcategory_id:r.id,item_subcategory_name:r.name,file_name:null})),totalRecords:Number(total[0]?.n??0),filteredRecords:Number(filt[0]?.n??0)});
 }
 const extra=req.nextUrl.searchParams.get('excludeItemSubCategories')==='true'?' WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.item_subcategory_id=s.item_subcategory_id)':'';
 return out((await query(base+extra+' ORDER BY s.item_subcategory_id ASC')).map(mapped));
 }catch{return out({message:'Keyword API unavailable'},503);}}

export function writeGate(req:NextRequest){
 if(productionWritesEnabled())return productionAdminWriteGate(req);
const e=process.env;const host=(e.DB_HOST??'').toLowerCase();const name=e.DB_NAME??'';
 if(e.NODE_ENV==='production'||!['localhost','127.0.0.1','::1'].includes(host)||!/(qa|sandbox|test)/i.test(name)||e.SOURCEINDIA_KEYWORDS_WRITES_ENABLED!=='YES'||e.SOURCEINDIA_KEYWORDS_QA_DB_NAME!==name||!e.SOURCEINDIA_KEYWORDS_QA_TOKEN||e.SOURCEINDIA_KEYWORDS_QA_TOKEN.length<24||req.headers.get('x-sourceindia-qa-token')!==e.SOURCEINDIA_KEYWORDS_QA_TOKEN)return out({message:'Writes disabled outside isolated QA'},403);
 return null;}
export async function write(req:NextRequest,kind:'create'|'bulk-delete'){
 const denied=writeGate(req);if(denied)return denied;
 if(!(req.headers.get('content-type')??'').startsWith('application/json')||Number(req.headers.get('content-length')??0)>16384)return out({message:'JSON body required'},400);
 let body:Record<string,unknown>;try{const v:unknown=await req.json();if(!v||typeof v!=='object'||Array.isArray(v))return out({message:'Invalid body'},400);body=v as Record<string,unknown>;}catch{return out({message:'Invalid JSON'},400);}
 const db=localAccountDatabase();if(!db)return out({message:'Local QA database unavailable'},503);
 let c;try{c=await db.getConnection();}catch{return out({message:'QA connection unavailable'},503);}
 try{
  await c.beginTransaction();
  const reject=async(message:string,status:number)=>{await c.rollback();return out({message},status);};
  if(kind==='create'){
   if(Object.keys(body).some(x=>!['name','names','item_subcategory_id','status'].includes(x)))return reject('Unknown field',400);
   const names=(Array.isArray(body.names)?body.names:[body.name]);if(!names.length||names.length>30||names.some(x=>typeof x!=='string'||!x.trim()||x.length>190))return reject('At least one valid name required',400);
   const clean=(names as string[]).map(x=>x.trim());const sub=num(String(body.item_subcategory_id??''));const status=body.status===undefined?1:Number(body.status);
   if(!sub)return reject('item_subcategory_id is required.',400);if(![0,1].includes(status))return reject('Invalid status',400);
   if(new Set(clean.map(x=>x.toLowerCase())).size!==clean.length)return reject('Duplicate names found in request.',409);
   const [exists]=await c.execute<RowDataPacket[]>('SELECT product_keyword_id FROM product_keywords WHERE LOWER(name) IN ('+clean.map(()=> 'LOWER(?)').join(',')+') LIMIT 1 FOR UPDATE',clean);
   if(exists.length)return reject('Keyword name must be unique.',409);
   const [subrow]=await c.execute<RowDataPacket[]>('SELECT item_subcategory_id FROM item_subcategory WHERE item_subcategory_id=? LIMIT 1',[sub]);if(!subrow.length)return reject('Item Sub Category not found',404);
   const [cols]=await c.execute<RowDataPacket[]>('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?',['product_keywords','code']);const hasCode=cols.length>0;
   const created:Record<string,unknown>[]=[];
   for(const name of clean){
    const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    const code=hasCode?'PKW-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,10).toUpperCase():null;
    const query=hasCode?'INSERT INTO product_keywords (name,item_subcategory_id,status,is_main,code,created_at,updated_at) VALUES (?,?,?,0,?,NOW(),NOW())':'INSERT INTO product_keywords (name,item_subcategory_id,status,is_main,created_at,updated_at) VALUES (?,?,?,0,NOW(),NOW())';
    const [insert]=await c.execute<import('mysql2/promise').ResultSetHeader>(query,hasCode?[name,sub,status,code!]:[name,sub,status]);
    created.push({id:insert.insertId,name,slug,item_subcategory_id:sub,status,is_main:0,...(hasCode?{code}:{})});
   }
   await c.commit();return out({message:created.length>1?'Product keywords created':'Product keyword created',itemSubCategories:created,itemSubCategory:created[0]},201);
  }
  if(Object.keys(body).length!==1||!Array.isArray(body.ids)||!body.ids.length||body.ids.length>50)return reject('Please provide an array of IDs to delete.',400);
  const ids=body.ids.map(v=>num(String(v)));if(ids.some(x=>x===null)||new Set(ids).size!==ids.length)return reject('Invalid IDs',400);
  const [found]=await c.execute<RowDataPacket[]>('SELECT product_keyword_id AS id,item_subcategory_id,is_main FROM product_keywords WHERE product_keyword_id IN ('+ids.map(()=>'?').join(',')+') FOR UPDATE',ids);
  if(!found.length)return reject('No Product Keywords found with the given IDs.',404);
  const candidates=found.filter(x=>Number(x.is_main)!==1);const keys=candidates.map(x=>Number(x.id));
  if(keys.length){const subcats=[...new Set(candidates.map(x=>Number(x.item_subcategory_id)))];const [usage]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM products WHERE keyword_id IN ('+keys.map(()=>'?').join(',')+') OR item_subcategory_id IN ('+subcats.map(()=>'?').join(',')+')',[...keys,...subcats]);if(Number(usage[0]?.n??0)>0)return reject('Selected Product Keywords are used by products.',409);
   await c.execute('DELETE FROM product_keywords WHERE product_keyword_id IN ('+keys.map(()=>'?').join(',')+') AND is_main<>1',keys);
  }
  await c.commit();const skippedCount=found.length-keys.length;return out({message:`${keys.length} Product Keyword(s) deleted.${skippedCount?` ${skippedCount} main keyword(s) skipped.`:''}`,deletedIds:keys,skippedCount});
 }catch{try{await c.rollback();}catch{}return out({message:'QA write unavailable'},503);}finally{c.release();}
}
