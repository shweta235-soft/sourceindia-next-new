/** BULK175: native Categories Part 2. Read-only SQL; no legacy express dispatch. */
import type { NextRequest } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { localAccountDatabase } from '@/lib/localAccountDatabase';

type R = RowDataPacket;
type Obj = Record<string, unknown>;
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const bad=()=>json({message:'Invalid request.'},400);
const unavailable=()=>json({error:'Local database unavailable.'},503);
const id=(v:unknown)=>Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):null;
function paging(q:URLSearchParams){const rawP=q.get('page')??'1',rawL=q.get('limit')??'8';if(!/^[1-9]\d{0,5}$/.test(rawP)||!/^[1-9]\d{0,2}$/.test(rawL))return null;const page=Number(rawP),limit=Number(rawL);if(limit>100||!Number.isSafeInteger((page-1)*limit))return null;return {page,limit,offset:(page-1)*limit};}
function queries(){const db=localAccountDatabase();if(!db)throw Error('DB_UNAVAILABLE');return async(sql:string,args:unknown[]=[]):Promise<R[]>=>{const [rows]=await db.execute<R[]>(sql,args);return rows;};}
function fail(err:unknown){return unavailable();}
const cats=`SELECT category_id AS id,name,cat_file_id,slug FROM categories WHERE is_delete=0 AND status=1`;
const subs=`SELECT sub_category_id AS id,name,category,slug,file_id FROM sub_categories WHERE is_delete=0 AND status=1`;
const itemcats=`SELECT item_category_id AS id,name,category_id,subcategory_id,slug,file_id FROM item_category WHERE status=1`;
const itemsubs=`SELECT item_subcategory_id AS id,name,category_id,subcategory_id,item_category_id,slug,file_id FROM item_subcategory WHERE status=1`;
const its=`SELECT item_id AS id,name,item_category_id,item_sub_category_id,slug,file_id FROM items WHERE status=1`;
const numeric=(r:R,key:string)=>Number(r[key]??0);
const img=(files:Map<number,unknown>,key:unknown)=>files.get(Number(key))??null;
async function images(q:(sql:string,args?:unknown[])=>Promise<R[]>){const rows=await q('SELECT upload_image_id AS id,file FROM upload_images');return new Map<number,unknown>(rows.map(r=>[numeric(r,'id'),r.file]));}
const group=<T extends R>(rows:T[],key:string)=>{const result=new Map<number,T[]>();for(const row of rows){const k=numeric(row,key);const current=result.get(k)??[];current.push(row);result.set(k,current);}return result;};
const paged=(req:NextRequest)=>paging(req.nextUrl.searchParams);
const emptyPg=(p:{page:number;limit:number;offset:number},total:number)=>({total,page:p.page,limit:p.limit,hasMore:p.offset+p.limit<total});
export async function categoryGraph(kind:'products'|'sellers'){
 try{const q=queries();const categories=await q('SELECT category_id AS id,name FROM categories WHERE is_delete=0 AND status=1 ORDER BY category_id ASC');if(kind==='products'){
  if(!categories.length)return json({labels:[],datasets:[]});
  const counts=await q('SELECT category,is_approve,COUNT(*) AS n FROM products WHERE is_delete=0 AND is_approve IN (0,1) GROUP BY category,is_approve');const countsMap=new Map(counts.map(r=>[`${r.category}:${r.is_approve}`,Number(r.n)]));
  return json({labels:categories.map(r=>r.name),datasets:[{label:'Approved',data:categories.map(r=>countsMap.get(`${r.id}:1`)??0),backgroundColor:'#4CAF50'},{label:'Unapproved',data:categories.map(r=>countsMap.get(`${r.id}:0`)??0),backgroundColor:'#FF5722'}]});
 }
 const counts=await q('SELECT category_id,COUNT(DISTINCT user_id) AS n FROM seller_categories GROUP BY category_id');const map=new Map(counts.map(r=>[numeric(r,'category_id'),Number(r.n)]));return json({labels:categories.map(r=>r.name),datasets:[{label:'Sellers',data:categories.map(r=>map.get(numeric(r,'id'))??0),backgroundColor:'#0d6efd'}]});
 }catch(e){return fail(e);}
}
export async function categoryProductCategories(req:NextRequest){
 try{const q=queries(),raw=req.nextUrl.searchParams.get('userId');if(raw!==null&&!id(raw))return bad();const uid=raw?id(raw):null;
 const rows=uid?await q('SELECT category,company_id FROM products WHERE user_id=? AND is_delete=0',[uid]):await q('SELECT category,company_id FROM products WHERE is_delete=0');
 const categorySet=new Set<number>(),byCompany=new Map<number,Set<number>>();for(const r of rows){for(const x of String(r.category??'').split(',')){const k=id(x.trim());if(!k)continue;categorySet.add(k);if(r.company_id){const company=byCompany.get(k)??new Set<number>();company.add(Number(r.company_id));byCompany.set(k,company);}}}
 if(!categorySet.size)return uid?json({userId:uid,category_ids:'',categories:''}):json([]);
 const all=await q('SELECT category_id AS id,name,status FROM categories WHERE is_delete=0');const active=new Map<number,string>(all.filter(r=>uid||Number(r.status)===1).map(r=>[numeric(r,'id'),String(r.name)]));const IDs=[...categorySet];
 if(uid)return json({userId:uid,category_ids:IDs.join(','),categories:IDs.map(k=>active.get(k)).filter(Boolean).join(', ')});
 return json(IDs.map(k=>({id:k,name:active.get(k)??'',company_count:byCompany.get(k)?.size??0})).filter(r=>r.name).sort((a,b)=>a.name.localeCompare(b.name)));
 }catch(e){return fail(e);}
}
export async function categoryMaster(){
 try{const q=queries();const [ca,su,ic,isc,it]=await Promise.all([
 q('SELECT category_id AS id,name FROM categories WHERE is_delete=0'),q('SELECT sub_category_id AS id,name,category FROM sub_categories WHERE is_delete=0'),q('SELECT item_category_id AS id,name,category_id,subcategory_id FROM item_category WHERE status=1'),q('SELECT item_subcategory_id AS id,name,item_category_id FROM item_subcategory WHERE status=1'),q('SELECT item_id AS id,name,item_category_id FROM items WHERE status=1')]);
 const flat:Obj[]=[];function push(c:R,s?:R,i?:R,z?:R,t?:R){flat.push({category_id:c.id,category_name:c.name,subcategory_id:s?.id??'',subcategory_name:s?.name??'',item_category_id:i?.id??'',item_category_name:i?.name??'',item_subcategory_id:z?.id??'',item_subcategory_name:z?.name??'',item_id:t?.id??'',item_name:t?.name??''});}
 for(const c of ca){const S=su.filter(s=>s.category===c.id);if(!S.length)push(c);for(const s of S){const I=ic.filter(i=>i.category_id===c.id&&i.subcategory_id===s.id);if(!I.length)push(c,s);for(const i of I){const Z=isc.filter(z=>z.item_category_id===i.id);if(!Z.length){const T=it.filter(t=>t.item_category_id===i.id);if(!T.length)push(c,s,i);for(const t of T)push(c,s,i,undefined,t);}for(const z of Z){const T=it.filter(t=>t.item_category_id===i.id);if(!T.length)push(c,s,i,z);for(const t of T)push(c,s,i,z,t);}}}}
 return json(flat);
 }catch(e){return fail(e);}
}
export async function categoryHierarchy(req:NextRequest,kind:'category-item'|'sub-category-item'|'item-category'|'sub-items'|'items'){
 const p=paged(req);if(!p)return bad();const slug=req.nextUrl.searchParams.get('slug');if(slug!==null&&slug.length>150)return bad();
 try{const q=queries();const files=await images(q);
 if(kind==='category-item'){
 const rawLimit=req.nextUrl.searchParams.get('limit');const limit=rawLimit?Number(rawLimit):null;if(limit!==null&&(!Number.isInteger(limit)||limit<1||limit>100))return bad();
 const isHome=req.nextUrl.searchParams.get('is_home');if(isHome!==null&&!/^[01]$/.test(isHome))return bad();const C=await q(cats+(isHome==='1'?' AND top_category=1':'')+' ORDER BY category_id ASC'+(limit?' LIMIT ?':''),limit?[limit]:[]);const [S,I,counts]=await Promise.all([q(subs+' ORDER BY sub_category_id ASC'),q(itemcats),q('SELECT category,sub_category,item_category_id,COUNT(*) AS n FROM products WHERE status=1 AND is_delete=0 GROUP BY category,sub_category,item_category_id')]);const map=new Map(counts.map(r=>[`${r.category}_${r.sub_category}_${r.item_category_id}`,Number(r.n)]));const byI=group(I,'subcategory_id');const byS=group(S,'category');
 return json(C.map(c=>({id:c.id,name:c.name,slug:c.slug,file_name:img(files,c.cat_file_id),subcategories:(byS.get(numeric(c,'id'))??[]).slice(0,6).map(s=>{const children=(byI.get(numeric(s,'id'))??[]).map(i=>({id:i.id,name:i.name,slug:i.slug,file_name:img(files,i.cat_file_id??i.file_id),product_count:map.get(`${i.category_id}_${i.subcategory_id}_${i.id}`)??0}));return {id:s.id,name:s.name,slug:s.slug,item_categories:children,file_name:img(files,s.file_id),product_count:children.reduce((n,i)=>n+i.product_count,0)};})})));
 }
 if(kind==='sub-category-item'){
 const C=await q('SELECT category_id AS id,name,cat_file_id,slug FROM categories WHERE slug=? ORDER BY category_id ASC',[slug]);if(!C.length)return json({message:'Category not found',data:[]});const IDS=C.map(c=>numeric(c,'id'));const S=await q(subs+' AND category IN ('+IDS.map(()=>'?').join(',')+') ORDER BY sub_category_id ASC LIMIT ? OFFSET ?',[...IDS,p.limit,p.offset]);const I=await q(itemcats);const count=await q('SELECT COUNT(*) AS n FROM sub_categories WHERE is_delete=0 AND status=1 AND category IN ('+IDS.map(()=>'?').join(',')+')',IDS);
 const productCounts=await q('SELECT p.sub_category,p.item_category_id,p.category,COUNT(*) AS n FROM products p INNER JOIN users u ON u.user_id=p.user_id AND u.status=1 AND u.is_approve=1 AND u.is_delete=0 WHERE p.status=1 AND p.is_delete=0 AND p.is_approve=1 GROUP BY p.category,p.sub_category,p.item_category_id');const map=new Map(productCounts.map(r=>[`${r.category}_${r.sub_category}_${r.item_category_id}`,Number(r.n)]));const byI=group(I,'subcategory_id');const byS=group(S,'category');
 const category=C.map(c=>({id:c.id,name:c.name,slug:c.slug,file_name:img(files,c.cat_file_id),subcategories:(byS.get(numeric(c,'id'))??[]).map(s=>({id:s.id,name:s.name,slug:s.slug,product_count:productCounts.filter(r=>r.sub_category===s.id).reduce((n,r)=>n+Number(r.n),0),item_categories:(byI.get(numeric(s,'id'))??[]).map(i=>({id:i.id,name:i.name,slug:i.slug,file_name:img(files,i.file_id),product_count:map.get(`${i.category_id}_${i.subcategory_id}_${i.id}`)??0})),file_name:img(files,s.file_id)}))}));return json({category:category[0],pagination:emptyPg(p,Number(count[0]?.n??0))});
 }
 if(kind==='item-category'||kind==='items'){
 const S=await q('SELECT s.sub_category_id AS id,s.name,s.category,s.slug,c.category_id AS cat_id,c.name AS cat_name,c.slug AS cat_slug FROM sub_categories s LEFT JOIN categories c ON c.category_id=s.category WHERE s.slug=? AND s.status=1 AND s.is_delete=0 LIMIT 1',[slug]);if(!S.length)return json({message:'Subcategory not found'},404);const s=S[0];const I=await q(itemcats+' AND subcategory_id=? LIMIT ? OFFSET ?',[s.id,p.limit,p.offset]);const count=await q('SELECT COUNT(*) AS n FROM item_category WHERE status=1 AND subcategory_id=?',[s.id]);const Z=kind==='item-category'?await q(itemsubs):await q(its);const counts=await q(kind==='item-category'?'SELECT item_category_id,item_subcategory_id,COUNT(*) AS n FROM products WHERE status=1 AND is_delete=0 AND category=? AND sub_category=? GROUP BY item_category_id,item_subcategory_id':'SELECT item_id,COUNT(*) AS n FROM products WHERE status=1 GROUP BY item_id',kind==='item-category'?[s.category,s.id]:[]);const grouped=group(Z,'item_category_id');const itemCount=new Map<number,number>(),subCount=new Map<number,number>();for(const r of counts){if(kind==='item-category'){itemCount.set(numeric(r,'item_category_id'),(itemCount.get(numeric(r,'item_category_id'))??0)+Number(r.n));subCount.set(numeric(r,'item_subcategory_id'),Number(r.n));}else subCount.set(numeric(r,'item_id'),Number(r.n));}
 const children=I.map(i=>({id:i.id,name:i.name,slug:i.slug,file_name:img(files,i.file_id),product_count:kind==='item-category'?(itemCount.get(numeric(i,'id'))??0):(grouped.get(numeric(i,'id'))?.length??0),items:(grouped.get(numeric(i,'id'))??[]).map(z=>({id:z.id,name:z.name,slug:z.slug,file_name:img(files,z.file_id),product_count:subCount.get(numeric(z,'id'))??0}))}));
 return json({subcategory:{id:s.id,name:s.name,slug:s.slug,...(kind==='item-category'?{product_count:[...itemCount.values()].reduce((a,b)=>a+b,0),category:{id:s.cat_id,name:s.cat_name,slug:s.cat_slug}}:{}),item_categories:children},pagination:emptyPg(p,Number(count[0]?.n??0))});
 }
 // sub-items: item-category by slug, with children, category and subcategory context
 const IC=await q('SELECT i.item_category_id AS id,i.name,i.slug,i.category_id,i.subcategory_id,c.name AS cat_name,c.slug AS cat_slug,s.name AS sub_name,s.slug AS sub_slug FROM item_category i LEFT JOIN categories c ON c.category_id=i.category_id LEFT JOIN sub_categories s ON s.sub_category_id=i.subcategory_id WHERE i.slug=? AND i.status=1 LIMIT 1',[slug]);if(!IC.length)return json({message:'Subcategory not found'},404);const sc=IC[0];const Z=await q(itemsubs+' AND item_category_id=? LIMIT ? OFFSET ?',[sc.id,p.limit,p.offset]);const count=await q('SELECT COUNT(*) AS n FROM item_subcategory WHERE status=1 AND item_category_id=?',[sc.id]);const products=await q('SELECT item_id,COUNT(*) AS n FROM products WHERE status=1 GROUP BY item_id');const countMap=new Map(products.map(r=>[numeric(r,'item_id'),Number(r.n)]));const T=await q(its);const byI=group(T,'item_sub_category_id');const children=Z.map(z=>({id:z.id,name:z.name,slug:z.slug,file_name:img(files,z.file_id),product_count:byI.get(numeric(z,'id'))?.length??0,items:(byI.get(numeric(z,'id'))??[]).map(t=>({id:t.id,name:t.name,slug:t.slug,file_name:img(files,t.file_id),product_count:countMap.get(numeric(t,'id'))??0}))}));return json({subcategory:{id:sc.id,name:sc.name,slug:sc.slug,category:{id:sc.category_id,name:sc.cat_name,slug:sc.cat_slug},sub_category:{id:sc.subcategory_id,name:sc.sub_name,slug:sc.sub_slug},item_categories:children},pagination:emptyPg(p,Number(count[0]?.n??0))});
 }catch(e){return fail(e);}
}
export async function categoryCreate(req:NextRequest){
 // Express create mutates upload_images, categories and conflict logs, and writes an upload/category file.
 // No partial CRUD: existing multipart/side effects must be proven before enabling QA writes.
 return json({message:'Category creation requires verified atomic upload and conflict-log parity; no changes made.'},501);
}
