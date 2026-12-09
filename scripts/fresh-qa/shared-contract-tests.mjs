import fs from 'node:fs';
import {signIn,insist} from './auth.mjs';
export const sharedContracts=JSON.parse(fs.readFileSync(new URL('./shared-contracts.json',import.meta.url),'utf8'));
const ident=x=>{insist(/^[a-zA-Z0-9_]+$/.test(x),'Bad SQL identifier');return '`'+x+'`';};
const eq=(a,b,msg)=>insist(String(a)===String(b),msg+': expected '+b+', got '+a);
const ok=(r,status=200)=>{insist(r.status===status&&r.data!==null,'Expected HTTP '+status+', got '+r.status);return r.data;};
const arr=(a,b,msg)=>insist(Array.isArray(a)&&JSON.stringify(a)===JSON.stringify(b),msg);
export function expandPath(url,ids){let i=0;const result=url.replace(/\[([^\]]+)\]/g,(_,key)=>{const count=key.startsWith('...')?ids.length-i:1;const values=ids.slice(i,i+count);i+=count;insist(values.length===count&&count>0&&values.every(x=>Number.isSafeInteger(Number(x))&&Number(x)>0),'Missing positive fixture ID');return values.map(x=>encodeURIComponent(String(x))).join('/');});insist(i===ids.length,'Unused fixture ID');return result;}
const specs={
 'product-categories':['categories','category_id',true,[],'category'], 'product-subcategories':['sub_categories','sub_category_id',true,['category'],'sub_category'], 'item-categories':['item_category','item_category_id',true,['category_id','subcategory_id'],'item_category_id'], 'item-subcategories':['item_subcategory','item_subcategory_id',true,['category_id','subcategory_id','item_category_id'],'item_subcategory_id'], 'product-keywords':['product_keywords','product_keyword_id',false,['item_subcategory_id'],'item_subcategory_id'], items:['items','item_id',true,['category_id','subcategory_id','item_category_id','item_sub_category_id'],'item_id']};
const extras={'ticket-categories':['ticket_categories','ticket_category_id','name',false],testimonials:['testimonials','testimonial_id','name',true],'faq-categories':['faqcategories','faqcategory_id','name',false],faqs:['faqs','faq_id','title',true],'knowledge-center':['knowledge_centers','knowledge_center_id','name',true],'interest-categories':['interest_categories','interest_category_id','name',false],'seo-pages':['seo_pages','seo_page_id','title',false],'front-menu':['front_menu','front_menu_id','name',false]};
export async function testSharedContracts(s,inventory,results,log,signal){
 const auth=await signIn(s,'admin'),f=s.fixtures;const registered=new Set(inventory.map(x=>x.key));
 const sql=async(q,a=[])=>{const [r]=await s.db.execute(q,a);return r;};const count=async(t,w='1=1',a=[])=>Number((await sql('SELECT COUNT(*) AS n FROM '+ident(t)+' WHERE '+w,a))[0].n);
 const row=async(t,pk,id)=>(await sql('SELECT * FROM '+ident(t)+' WHERE '+ident(pk)+'=?',[id]))[0];
 const seed=(t,values)=>s.seedFixture(t,values); const call=(m,p,b,a=auth)=>s.request(m,p,b,a);
 const denied=async(m,p,b)=>eq((await call(m,p,b,{})).status,401,'Anonymous request must be denied');
 const check=async(c,run)=>{if(signal?.aborted)throw Error('Cancelled');log(c.key+' | source-mapped DB assertions');try{await run();results.set(c.key,{status:'PASS',detail:'Source-mapped functional assertions passed'});}catch(e){results.set(c.key,{status:'FAIL',detail:String(e.message).slice(0,300)});}};
 // Dedicated records in a disposable DB; mutations never target non-QA rows.
 const ids={sellers:f.seller,buyers:f.buyer,users:f.buyer,companies:f.sellerCompany,enquiries:f.enquiry,tickets:f.ticket};
 ids['buyer-enquiries']=await seed('buyerenquiry',{user_id:f.buyer,reciever_id:f.seller,title:s.key+' Buyer enquiry',message:'QA message'});
 const management={sellers:['users','user_id','is_seller=1 AND is_delete=0 AND status=1 AND is_complete=1 AND is_approve=1 AND member_role=1','email'],buyers:['users','user_id','is_seller=0 AND is_delete=0 AND status=1 AND is_complete=1 AND is_approve=1 AND member_role=1','email'],users:['users','user_id','is_delete=0','email'],companies:['company_info','company_id','is_delete=0','organization_name'],enquiries:['enquiries','enquiry_id','is_delete=0','enquiry_number'],tickets:['tickets','tickets_id','category='+Number(f.ticketCategory),'ticket_id'],'buyer-enquiries':['buyerenquiry','buyerenquiry_id','1=1','title']};
 const content={'email-templates':['emails','email_id','title',false],'newsletter-circulars':['news_latters','newsletter_id','title',true],registrations:['registrations','registration_id','name',true]};
 const emailFields={title:s.key+' Email template',subject:'QA subject',description:'QA description',message:'QA body',is_seller_direct:0,status:1};
 const contentIds={'email-templates':await seed('emails',emailFields),'newsletter-circulars':await seed('news_latters',{title:s.key+' Circular',subject:'QA subject',description:'QA body'}),registrations:await seed('registrations',{name:s.key+' Registration',email:'registration@qa.invalid',organization:'QA Org',designation:'QA Developer',category:'QA',state:f.state,city:f.city})};
 const userCategory=await seed('user_category',{name:s.key+' User category',type:1,user_type:1});
 const keyword=await seed('product_keywords',{name:s.key+' Keyword',item_subcategory_id:f.itemSubcategory,is_main:1});
 const faqCat=await seed('faqcategories',{name:s.key+' FAQ category'});
 const extraIds={'ticket-categories':f.ticketCategory,'interest-categories':f.interestCategory,'faq-categories':faqCat,faqs:await seed('faqs',{title:s.key+' FAQ',description:'QA answer',category:faqCat}),testimonials:await seed('testimonials',{name:s.key+' Testimonial',description:'QA text'}),'knowledge-center':await seed('knowledge_centers',{name:s.key+' Knowledge',video_url:'https://example.invalid/video'}),'seo-pages':await seed('seo_pages',{title:s.key+' SEO',slug:s.key.toLowerCase()}),'front-menu':await seed('front_menu',{name:s.key+' Menu',link:'/faq',is_show:1,type:1})};
 const taxonomyIds={'product-categories':f.category,'product-subcategories':f.subcategory,'item-categories':f.itemCategory,'item-subcategories':f.itemSubcategory,'product-keywords':keyword,items:f.item};
 // Nonzero relationships allow charts to detect incorrect joins and aggregation.
 await seed('seller_categories',{user_id:f.seller,category_id:f.category,subcategory_id:f.subcategory});
 await seed('buyer_sourcing_interests',{user_id:f.buyer,item_category_id:f.itemCategory,item_subcategory_id:f.itemSubcategory});
 for(const c of sharedContracts){if(!registered.has(c.key))continue;await check(c,async()=>{
  const {fn,kind,op,method}=c;
  if(fn==='bulk109Handle'){
   const [t,pk,w,field]=management[kind],id=ids[kind];const expected=await row(t,pk,id),p=expandPath(c.url,op==='detail'?[id]:[]);await denied(method,p);const query='?page=1&limit=100&search='+encodeURIComponent(expected[field]);
   if(op==='detail'){const d=ok(await call('GET',p));eq(d.item?.id,id,'Detail identity');eq(d.item?.[field],expected[field],'Detail value');eq((await call('GET',p.replace(/\d+$/,'999999999'))).status,404,'Missing record');return;}
   if(op==='count'||op==='summary'){const d=ok(await call('GET',p));let total=await count(t,w);if(kind==='sellers')total=await count('users','is_seller=1 AND EXISTS(SELECT 1 FROM company_info c WHERE c.company_id=users.company_id)');if(kind==='buyers')total=await count('users','is_seller=0');eq(d.total,total,'DB total');if(kind==='buyer-enquiries'&&op==='summary'){const [r]=await sql('SELECT COUNT(DISTINCT user_id) AS a,COUNT(DISTINCT reciever_id) AS b FROM buyerenquiry');eq(d.senders,r.a,'Distinct senders');eq(d.receivers,r.b,'Distinct receivers');}return;}
   const d=ok(await call('GET',p+query)),list=op==='list'?d.items:d.data;insist(Array.isArray(list)&&list.some(x=>Number(x.id)===Number(id)&&String(x[field])===String(expected[field])),'Expected dummy DB row missing');insist(list.every(x=>!['password','real_password','otp','token','remember_token'].some(k=>Object.hasOwn(x,k))),'Sensitive fields returned');eq((await call('GET',p+'?page=0')).status,400,'Invalid pagination');return;
  }
  if(fn==='bulk108ContentHandle'){
   const [t,pk,field,soft]=content[kind],id=contentIds[kind];const p=expandPath(c.url,c.url.includes('[imageId]')?[id,await seed('upload_images',{file:'qa-only.png'})]:c.url.includes('[id]')?[id]:[]);const original=await row(t,pk,id);let body;
   if(op==='create')body=kind==='email-templates'?{...emailFields,title:s.key+' API-created template'}:{title:s.key+' New circular',subject:'QA',description:'QA'};
   if(op==='update')body={title:s.key+' Updated '+kind};if(op==='clone')body={id};if(op==='deleteStatus')body={is_delete:1};if(op==='deleteSelected')body={ids:[id]};
   await denied(method,p,body);
   if(op==='delete'||(op==='create'&&kind==='newsletter-circulars')){const before=await count(t);const r=await call(method,p,body);eq(r.status,409,'Documented disabled operation');eq(await count(t),before,'Disabled operation changed DB');throw Error('Application intentionally disables this operation (HTTP 409); positive workflow cannot pass');}
   if(op==='create'){const d=ok(await call(method,p,body),201);eq((await row(t,pk,d.id))?.title,body.title,'Created DB title');eq((await call(method,p,{})).status,400,'Invalid create');return;}
   if(op==='update'){ok(await call(method,p,body));eq((await row(t,pk,id))?.title,body.title,'Updated DB title');eq((await call(method,p,{})).status,400,'Invalid update');return;}
   if(op==='clone'){const d=ok(await call(method,p,body),201);const clone=await row(t,pk,d.newId);eq(clone?.title,original.title+' (Clone)','Cloned title');eq(clone?.subject,original.subject,'Cloned subject');return;}
   if(op==='deleteStatus'||op==='deleteSelected'){ok(await call(method,p,body));eq((await row(t,pk,id))?.is_delete,1,'Soft delete DB flag');if(op==='deleteStatus'){ok(await call(method,p,{is_delete:0}));eq((await row(t,pk,id))?.is_delete,0,'Restore DB flag');}else await sql('UPDATE registrations SET is_delete=0 WHERE registration_id=?',[id]);return;}
   if(op==='userTypes'){const d=ok(await call(method,p));insist(d.items?.some(x=>Number(x.id)===userCategory&&x.name===s.key+' User category'),'Dummy user category missing');return;}
   if(op==='detail'){const d=ok(await call(method,p));eq(d.item?.id,id,'Detail ID');eq(d.item?.[field],original[field],'Detail DB value');return;}
   if(op==='count'){const d=ok(await call(method,p));eq(d.total,await count(t,soft?'is_delete=0':'1=1'),'Total DB count');if(kind==='registrations')eq(d.deleted,await count(t,'is_delete=1'),'Deleted count');return;}
   const d=ok(await call(method,p+'?page=1&limit=100&search='+encodeURIComponent(original[field]))),list=op==='list'?d.items:d.data;insist(Array.isArray(list)&&list.some(x=>Number(x.id)===id&&x[field]===original[field]),'Dummy DB row missing');eq((await call(method,p+'?page=0')).status,400,'Invalid pagination');return;
  }
  if(fn==='bulk115AdminServer'){
   const [t,pk,field,soft]=extras[kind],id=extraIds[kind],expected=await row(t,pk,id),p=c.url;await denied('GET',p);const d=ok(await call('GET',p+'?q='+encodeURIComponent(expected[field])+'&limit=100'));const n=await count(t,(soft?'is_delete=0 AND ':'')+ident(field)+' LIKE ?',['%'+expected[field]+'%']);if(op==='count')eq(d.total,n,'Filtered DB count');else{eq(d.filteredRecords,n,'Filtered DB count');insist(d.data?.some(x=>Number(x.id)===id&&x.name===expected[field]),'Dummy row absent');}eq((await call('GET',p+'?limit=0')).status,400,'Invalid pagination');return;
  }
  const [t,pk,soft,parents,productKey]=specs[kind],id=taxonomyIds[kind],expected=await row(t,pk,id),parentValues=parents.slice(0,c.parents||0).map(x=>expected[x]);
  const p=expandPath(c.url,op==='keyword'?[f.itemSubcategory]:parentValues);await denied('GET',p);
  if(fn==='bulk115AdminChart'){
   const d=ok(await call('GET',p));const labels=await sql('SELECT '+ident(pk)+' AS id,name FROM '+ident(t)+' WHERE status=1'+(soft?' AND is_delete=0':'')+' ORDER BY '+ident(pk)+' ASC LIMIT 500');arr(d.labels,labels.map(x=>x.name),'Chart labels differ from DB');insist(d.labels.includes(expected.name),'Dummy chart label missing');
   if(op==='product'){const values=await sql('SELECT '+ident(productKey)+' AS id,SUM(is_approve=1) AS a,SUM(is_approve=0) AS b FROM products WHERE is_delete=0 GROUP BY '+ident(productKey));const map=new Map(values.map(x=>[Number(x.id),x]));arr(d.datasets?.[0]?.data,labels.map(x=>Number(map.get(Number(x.id))?.a??0)),'Approved chart values');arr(d.datasets?.[1]?.data,labels.map(x=>Number(map.get(Number(x.id))?.b??0)),'Unapproved chart values');}else{const col=op==='seller'?(kind==='product-categories'?'category_id':'subcategory_id'):(kind==='item-categories'?'item_category_id':'item_subcategory_id');const values=await sql('SELECT '+ident(col)+' AS id,COUNT(DISTINCT user_id) AS n FROM '+ident(op==='seller'?'seller_categories':'buyer_sourcing_interests')+' GROUP BY '+ident(col));const map=new Map(values.map(x=>[Number(x.id),Number(x.n)]));arr(d.datasets?.[0]?.data,labels.map(x=>map.get(Number(x.id))??0),'Distinct user chart counts');}eq((await call('GET',p+'?invalid=1')).status,400,'Unexpected query accepted');return;
  }
  if(op==='keyword'){const d=ok(await call('GET',p));insist(d.data?.some(x=>Number(x.id)===keyword&&x.name===expected.name&&x.is_used===true),'Keyword identity or usage mismatch');eq(d.pagination?.total,await count(t,'item_subcategory_id=?',[f.itemSubcategory]),'Keyword count');return;}
  const d=ok(await call('GET',p+'?q='+encodeURIComponent(expected.name)+'&limit=100'));const clauses=[...(soft?['is_delete=0']:[]),...(op==='active'?['status=1']:[]),...parents.slice(0,parentValues.length).map(x=>ident(x)+'=?'),'name LIKE ?'];eq(d.pagination?.total,await count(t,clauses.join(' AND '),[...parentValues,'%'+expected.name+'%']),'Filtered taxonomy count');insist(d.data?.some(x=>Number(x.id)===id&&x.name===expected.name),'Dummy hierarchy row absent');eq((await call('GET',p+'?page=0')).status,400,'Invalid pagination');
 });}
}
