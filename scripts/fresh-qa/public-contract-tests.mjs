import fs from 'node:fs';
import {signIn,insist} from './auth.mjs';
export const publicContracts=JSON.parse(fs.readFileSync(new URL('./public-contracts.json',import.meta.url),'utf8'));
const equal=(a,b,m)=>insist(String(a)===String(b),`${m}: expected ${b}, got ${a}`);
const status=(r,n=200)=>{equal(r.status,n,'HTTP status');return r.data;};
const ident=s=>{insist(/^[a-z_]+$/.test(s),'Invalid SQL identifier');return '`'+s+'`';};
export function resolve(url,values){return url.replace(/\[([^\]]+)\]/g,(_,k)=>{insist(Object.hasOwn(values,k)&&values[k]!==undefined&&values[k]!==null&&String(values[k]).length>0,'Missing fixture '+k);return encodeURIComponent(String(values[k]));});}
export function assertRow(row,id,field,value){insist(row&&typeof row==='object','Missing response row');equal(row.id,id,'Row identity');equal(row[field],value,'Row field '+field);}
export function assertList(rows,id,field,value){insist(Array.isArray(rows),'Expected response list');assertRow(rows.find(r=>String(r.id)===String(id)),id,field,value);}
export async function testPublicContracts(s,items,results,log,signal){
 const f=s.fixtures, registered=new Set(items.map(x=>x.key));let auth;let loginError;const seed=s.seedFixture;
 const sql=async(q,a=[])=>{const [r]=await s.db.execute(q,a);return r;};
 const count=async(t,w='1=1',a=[])=>Number((await sql(`SELECT COUNT(*) AS n FROM ${ident(t)} WHERE ${w}`,a))[0].n);
 const get=async(t,pk,id)=>(await sql(`SELECT * FROM ${ident(t)} WHERE ${ident(pk)}=?`,[id]))[0];
 const request=(m,p,b,a={})=>s.request(m,p,b,a);
 const run=async(c,fn)=>{if(signal?.aborted)throw Error('Cancelled');log(c.key+' | independent public contract');try{await fn();results.set(c.key,{status:'PASS',detail:'Dummy identity, response and applicable DB assertions passed'});}catch(e){results.set(c.key,{status:'FAIL',detail:String(e.message).slice(0,350)});}};
 const families={subcategories:['sub_categories','sub_category_id',f.subcategory,{category:f.category}], 'item-categories':['item_category','item_category_id',f.itemCategory,{category_id:f.category,subcategory_id:f.subcategory}], 'item-subcategories':['item_subcategory','item_subcategory_id',f.itemSubcategory,{category_id:f.category,subcategory_id:f.subcategory,item_category_id:f.itemCategory}],items:['items','item_id',f.item,{category_id:f.category,subcategory_id:f.subcategory,item_category_id:f.itemCategory,item_sub_category_id:f.itemSubcategory}], 'product-keywords':['product_keywords','product_keyword_id',null,{item_subcategory_id:f.itemSubcategory}]};
 families['product-keywords'][2]=await seed('product_keywords',{name:s.key+' Public keyword',item_subcategory_id:f.itemSubcategory,is_main:1});
 // Explicit inactive rows must never leak into public taxonomy results. Run before other suites mutate fixtures.
 const inactive={};for(const [k,[t,pk,id,parents]] of Object.entries(families))inactive[k]=await seed(t,{name:s.key+' Inactive '+k,status:0,...parents,...(k==='product-keywords'?{}:{slug:s.key.toLowerCase()+'-inactive-'+k})});
 const params={categoryId:f.category,subcategoryId:f.subcategory,itemCategoryId:f.itemCategory,itemSubcategoryId:f.itemSubcategory};
 for(const c of publicContracts.filter(c=>c.group==='taxonomy'&&registered.has(c.key)))await run(c,async()=>{
  if(c.kind==='summary'||c.kind==='search'){
   const d=status(await request('GET',c.url+(c.kind==='search'?'?q='+encodeURIComponent(s.key):'')));
   for(const [k,[t,pk,id]] of Object.entries(families)){
    const row=await get(t,pk,id);insist(row,'Missing DB fixture');
    if(c.kind==='summary')equal(d.counts?.[k],await count(t,k==='product-keywords'?'status=1':'status=1 AND is_delete=0'),'Active '+k+' count');
    else {
      const expected=await sql('SELECT '+ident(pk)+' AS id FROM '+ident(t)+' WHERE status=1'+(k==='product-keywords'?'':' AND is_delete=0')+' AND name LIKE ? ORDER BY '+ident(pk)+' ASC LIMIT 10',['%'+s.key+'%']);
      insist(Array.isArray(d.data?.[k]),'Missing search group '+k);
      equal(d.data[k].map(x=>Number(x.id)).join(','),expected.map(x=>Number(x.id)).join(','),'First ten active results for '+k);
      const specific=status(await request('GET',c.url+'?q='+encodeURIComponent(row.name)));
      assertList(specific.data?.[k],id,'name',row.name);
      insist(!d.data[k].some(x=>String(x.id)===String(inactive[k])),'Inactive record leaked');
    }
   }
   if(c.kind==='search')equal(d.query,s.key,'Search echo');status(await request('GET',c.url+'?unknown=1'),400);return;
  }
  const [t,pk,id]=families[c.family],row=await get(t,pk,id);insist(row,'Missing fixture');const p=resolve(c.url,{...params,id});
  if(c.kind==='detail'){assertRow(status(await request('GET',p)).data,id,'name',row.name);status(await request('GET',resolve(c.url,{...params,id:inactive[c.family]})),404);status(await request('GET',resolve(c.url,{...params,id:0})),400);return;}
  const d=status(await request('GET',p+'?q='+encodeURIComponent(s.key)+(c.kind==='list'?'&page=1&limit=50':'')));
  const columns = {
    categoryId: t === 'sub_categories' ? 'category' : 'category_id',
    subcategoryId: 'subcategory_id',
    itemCategoryId: 'item_category_id',
    itemSubcategoryId: t === 'items' ? 'item_sub_category_id' : 'item_subcategory_id',
  };
  const filters = ['status=1', 'name LIKE ?'];
  const values = ['%'+s.key+'%'];
  if (c.family !== 'product-keywords') filters.push('is_delete=0');
  for (const [, key] of c.url.matchAll(/\[(\w+)\]/g)) {
    insist(Object.hasOwn(columns,key) && params[key], 'Unknown taxonomy parent '+key);
    filters.push(ident(columns[key])+'=?');
    values.push(params[key]);
  }
  const expected=await count(t,filters.join(' AND '),values);
  if(c.kind==='count')equal(d.total,expected,'Active filtered count');else {assertList(d.data,id,'name',row.name);equal(d.pagination?.total,expected,'Filtered total');insist(!d.data.some(x=>String(x.id)===String(inactive[c.family])),'Inactive record leaked');equal(d.pagination.page,1,'Page');equal(d.pagination.limit,50,'Limit');}
  status(await request('GET',p+'?unknown=1'),400);
 });
 for(const c of publicContracts.filter(c=>c.group==='location'&&registered.has(c.key)))await run(c,async()=>{
  const [table,pk,id]=c.family==='countries'?['countries','country_id',f.country]:c.family==='states'?['states','state_id',f.state]:['cities','city_id',f.city];const p=resolve(c.url,{country_id:f.country,state_id:f.state});const rows=status(await request('GET',p));const row=await get(table,pk,id);assertList(rows,id,'name',row.name);
  if(c.url.includes('[state_id]')){insist(rows.every(x=>Number(x.state_id)===Number(f.state)),'City parent filter incorrect');status(await request('GET',resolve(c.url,{state_id:0})),400);}
  if(c.url.includes('[country_id]')){insist(rows.every(x=>Number(x.country_id)===Number(f.country)),'State parent filter incorrect');const match=rows.find(x=>Number(x.id)===Number(f.state));const [[a],[b]]=await Promise.all([sql('SELECT COUNT(*) AS n FROM products p JOIN users u ON u.user_id=p.user_id WHERE u.country=? AND u.state=? AND u.status=1 AND u.is_approve=1 AND u.is_delete=0 AND p.status=1 AND p.is_approve=1 AND p.is_delete=0',[f.country,f.state]),sql('SELECT COUNT(DISTINCT u.company_id) AS n FROM users u JOIN company_info c ON c.company_id=u.company_id WHERE u.country=? AND u.state=? AND u.status=1 AND u.is_approve=1 AND u.is_delete=0 AND u.is_seller=1 AND c.is_delete=0',[f.country,f.state])]);equal(match.product_count,a.n,'Product count');equal(match.company_count,b.n,'Company count');status(await request('GET',p+'?category_ids=0'),400);}
 });
 for(const c of publicContracts.filter(c=>c.group==='native-location'&&registered.has(c.key)))await run(c,async()=>{
  const k=c.family,[table,pk,id]=k==='countries'?['countries','country_id',f.country]:k==='states'?['states','state_id',f.state]:['cities','city_id',f.city];const filter=c.url.endsWith('/by-country')?'countryId':c.url.endsWith('/by-state')?'stateId':null;const parent=filter==='countryId'?f.country:f.state;const u=c.url+(filter?'?'+filter+'='+parent:'');const d=status(await request('GET',u));const rows=d[k],row=await get(table,pk,id);assertList(rows,id,'name',row.name);
  if(filter){const col=filter==='countryId'?'country_id':'state_id';insist(rows.every(r=>String(r[col])===String(parent)),'Wrong parent returned');equal(rows.length,await count(table,col+'=?',[parent]),'Parent-filtered count');status(await request('GET',c.url),400);status(await request('GET',c.url+'?'+filter+'=0'),400);}else equal(rows.length,await count(table),'Location total');
 });
 // Public category/product contract: test approved/active fixtures and prove unapproved records are hidden.
 const hiddenCategory=await seed('categories',{name:s.key+' Hidden category',slug:s.key.toLowerCase()+'-hidden-cat',status:0});
 const hiddenProductSlug=s.key.toLowerCase()+'-hidden-product';const hiddenProduct=await seed('products',{title:s.key+' Hidden product',slug:hiddenProductSlug,user_id:f.seller,company_id:f.sellerCompany,category:f.category,sub_category:f.subcategory,is_approve:0});
 for(const c of publicContracts.filter(c=>c.group==='native-catalog'&&registered.has(c.key)))await run(c,async()=>{
  const k=c.family, [t,pk,id,field,hidden,hiddenSlug]=k==='categories'?['categories','category_id',f.category,'name',hiddenCategory,null]:k==='subcategories'?['sub_categories','sub_category_id',f.subcategory,'name',inactive.subcategories,null]:['products','product_id',f.product,'title',hiddenProduct,hiddenProductSlug];const r=await get(t,pk,id);const activeCount=async()=>k==='subcategories'?Number((await sql('SELECT COUNT(*) AS n FROM sub_categories s JOIN categories c ON c.category_id=s.category WHERE s.status=1 AND s.is_delete=0 AND c.status=1 AND c.is_delete=0'))[0].n):count(t,'status=1 AND is_delete=0'+(k==='products'?' AND is_approve=1':''));
  const p=resolve(c.url,{id:c.kind==='parent'?f.category:id,slug:r.slug});
  if(c.kind==='count'){equal(status(await request('GET',p)).total,await activeCount(),'Visible count');return;}
  if(c.kind==='detail'){const d=status(await request('GET',p)),single=k==='categories'?'category':k==='subcategories'?'subcategory':'product';assertRow(d[single],id,field,r[field]);status(await request('GET',resolve(c.url,{id:hidden,slug:hiddenSlug})),404);if(c.url.includes('[id]'))status(await request('GET',resolve(c.url,{id:0})),400);return;}
  const q=c.url==='/api/local/subcategories'?'?categoryId='+f.category:k==='products'?'?page=1&limit=50':'';const d=status(await request('GET',p+q));assertList(d[k],id,field,r[field]);insist(!d[k].some(x=>String(x.id)===String(hidden)),'Hidden record leaked');if(k==='products'){equal(d.pagination?.total,await activeCount(),'Visible product count');status(await request('GET',p+'?page=0'),400);}if(c.kind==='parent'){insist(d[k].every(x=>Number(x.category)===Number(f.category)),'Wrong category returned');if(c.url.includes('[id]'))status(await request('GET',resolve(c.url,{id:0})),400);else status(await request('GET',c.url),400);}
 });
 const color=await seed('colors',{title:s.key+' Color'}),core=await seed('core_activities',{name:s.key+' Core',color}),faqCat=await seed('faqcategories',{name:s.key+' FAQ category'});
 const specs={activities:['activities','activity_id','name',{coreactivity:core,status:1},'activity'],core_activities:['core_activities','core_activity_id','name',{color,status:1},'coreActivity'],faqs:['faqs','faq_id','title',{description:'QA answer',category:faqCat,status:1},'faq'],seo_pages:['seo_pages','seo_page_id','title',{slug:s.key.toLowerCase()+'-seo',meta_title:'QA meta',meta_keywords:'QA',meta_description:'QA description'},'seoPages'],testimonials:['testimonials','testimonial_id','name',{description:'QA review',status:1},null],pages:['pages','page_id','title',{description:'QA page',is_edit:1},null]};
 const fresh=async(kind,suffix)=>{const [t,pk,field,defaults]=specs[kind],label=s.key+' '+kind+' '+suffix;const values={...defaults,[field]:label};if(kind==='seo_pages')values.slug=s.key.toLowerCase()+'-'+suffix.toLowerCase().replace(/[^a-z0-9]/g,'');const id=await seed(t,values);return {id,label,values};};
 for(const c of publicContracts.filter(c=>c.group==='legacy-public'&&c.method==='GET'&&registered.has(c.key)))await run(c,async()=>{
  const k=c.family,[t,pk,field]=specs[k];const {id,label,values}=await fresh(k,'read'+publicContracts.indexOf(c));const p=resolve(c.url,{id,coreactivity:core,slug:values.slug});
  if(c.kind==='colors'){assertList(status(await request('GET',p)),color,'title',s.key+' Color');return;}
  if(c.kind==='count'){const d=status(await request('GET',p));if(k==='activities'){equal(d.activities,await count(t,'is_delete=0'),'Activities count');equal(d.coreActivities,await count('core_activities','is_delete=0'),'Core count');}else if(k==='faqs'){equal(d.faq,await count(t,'is_delete=0'),'FAQ count');equal(d.faqCategory,await count('faqcategories'),'FAQ category count');}else equal(d.total,await count(t,k==='core_activities'?'is_delete=0':'1=1'),'Count');return;}
  if(c.kind==='detail'||c.kind==='slug'){assertRow(status(await request('GET',p)),id,field,label);status(await request('GET',resolve(c.url,{id:999999999,slug:'not-found-'+s.key})),404);if(c.kind==='detail')status(await request('GET',resolve(c.url,{id:0})),400);return;}
  if(c.kind==='grid'){const d=status(await request('GET',p+'?page=1&limit=100&search='+encodeURIComponent(label)));assertList(d.data,id,field,label);equal(d.filteredRecords,1,'Filtered count');status(await request('GET',p+'?page=0'),400);return;}
  const d=status(await request('GET',p));assertList(d,id,field,label);if(c.kind==='parent'){insist(d.every(x=>Number(x.coreactivity)===Number(core)),'Activity parent mismatch');status(await request('GET',resolve(c.url,{coreactivity:0})),400);}
 });
 for(const c of publicContracts.filter(c=>c.group==='legacy-public'&&c.method!=='GET'&&registered.has(c.key)))await run(c,async()=>{
  if(!auth&&!loginError)try{auth=await signIn(s,'admin');}catch(e){loginError=e;}if(!auth)throw loginError;
  const k=c.family,[t,pk,field,defaults,responseKey]=specs[k],tag='write'+publicContracts.indexOf(c),label=s.key+' '+k+' '+tag;const {id,values}=await fresh(k,tag+' seed');const p=resolve(c.url,{id});const one=()=>get(t,pk,id);const call=(m,u,b)=>request(m,u,b,auth);const denied=async(m,u,b)=>{const r=await request(m,u,b);equal(r.status,401,'Anonymous write');};
  if(c.method==='POST'){const body={...defaults,[field]:label};if(k==='seo_pages')body.slug=s.key.toLowerCase()+'-'+tag;const before=await count(t);await denied('POST',p,body);equal(await count(t),before,'Denied create changed DB');const invalid=await call('POST',p,{unsupported_field:1});status(invalid,400);equal(await count(t),before,'Invalid create changed DB');const r=status(await call('POST',p,body),201),newId=r[responseKey]?.id;insist(Number(newId)>0,'Missing created ID');const actual=await get(t,pk,newId);for(const [key,val] of Object.entries(body))equal(actual?.[key],val,'Created '+key);equal(await count(t),before+1,'Created row count');return;}
  if(c.method==='PUT'){const body={[field]:label};await denied('PUT',p,body);equal((await one())[field],values[field],'Denied update changed row');status(await call('PUT',p,{unsupported_field:1}),400);status(await call('PUT',p,body));equal((await one())[field],label,'Updated field');return;}
  if(c.method==='PATCH'){const field=c.url.endsWith('/status')?'status':'is_delete';const original=Number((await one())[field]);await denied('PATCH',p,{[field]:1-original});equal((await one())[field],original,'Denied patch changed row');status(await call('PATCH',p,{[field]:2}),400);for(const value of [1-original,original]){status(await call('PATCH',p,{[field]:value}));equal((await one())[field],value,'Persisted flag');}return;}
  if(c.url.endsWith('/delete-selected')){const b=await fresh(k,tag+' bulk');const body={ids:[id,b.id]};await denied('DELETE',p,body);equal((await one()).is_delete,0,'Denied bulk deleted row');status(await call('DELETE',p,{ids:[]}),400);status(await call('DELETE',p,body));for(const n of body.ids)equal((await get(t,pk,n))?.is_delete,1,'Bulk soft delete');return;}
  await denied('DELETE',p);insist(await one(),'Denied delete changed row');status(await call('DELETE',p));insist(!await one(),'Record still in DB');status(await call('DELETE',p),404);
 });
}
