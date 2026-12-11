import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
import sharp from 'sharp';
import {signIn} from './auth.mjs';

export async function check(s,record,report){
  const f=s.fixtures,admin=await signIn(s,'admin'),buyer=await signIn(s,'buyer');
  const proof={'x-sourceindia-qa-token':s.restricted.token,'x-sourceindia-confirm-delete':'permanent'};
  const auth={...admin,...proof},base='/admin/api/local/',letters=base+'newsletter-circulars';
  const sql=async(q,args=[])=>(await s.db.execute(q,args))[0];
  const seed=s.seedFixture;
  const row=async(table,pk,id)=>(await sql('SELECT * FROM '+table+' WHERE '+pk+'=?',[id]))[0];
  const present=async(t,k,id)=>assert.ok(await row(t,k,id),'Missing '+t);
  const absent=async(t,k,id)=>assert.equal(await row(t,k,id),undefined,'Still present in '+t);
  const png=await sharp({create:{width:3,height:3,channels:3,background:'green'}}).png().toBuffer();
  const name=()=>randomUUID();
  async function image(area){
    const uuid=name();
    const filename=(area==='seo'?'si190-'+randomBytes(16).toString('hex'):area==='users'?'si183-'+randomBytes(16).toString('hex'):uuid)+'.png';
    const dir=area==='newsletters'?path.join(s.dir,'qa','newsletters'):path.join(s.mediaDir,area);
    await fs.mkdir(dir,{recursive:true});
    const full=path.join(dir,filename),file='upload/'+area+'/'+filename;
    await fs.writeFile(full,png,{flag:'wx'});
    const id=area==='seo'?null:await seed('upload_images',{uuid,file,ref_id:0});
    return {id,file,full};
  }
  async function intact(x){
    assert.deepEqual(await fs.readFile(x.full),png);
    if(x.id)assert.equal((await row('upload_images','upload_image_id',x.id))?.file,x.file);
  }
  async function gone(x){
    await assert.rejects(fs.stat(x.full),{code:'ENOENT'});
    if(x.id)await absent('upload_images','upload_image_id',x.id);
  }
  async function run(template,test){
    const result={key:'DELETE '+template,status:'FAIL',requests:[]};
    const del=async(url,expected,body,headers=auth)=>{
      const r=await s.request('DELETE',url,body,headers);
      result.requests.push({url,status:r.status});
      assert.ok([expected].flat().includes(r.status),url+' expected '+expected+', got '+r.status+' '+String(r.data?.message??'').slice(0,100));
      return r.data;
    };
    const guard=async(url,body)=>{
      await del(url,401,body,proof);
      await del(url,401,body,{...buyer,...proof});
      await del(url,403,body,{...auth,origin:'https://other.invalid','sec-fetch-site':'cross-site'});
      await del(url,403,body,{...auth,'x-sourceindia-qa-token':'invalid'});
      await del(url,403,body,{...auth,'x-sourceindia-confirm-delete':'no'});
    };
    try{result.evidence=await test(del,guard);result.status='PASS';result.detail='Deletion, protected cases and database state verified.'}
    catch(e){result.detail=String(e.message).slice(0,260);result.line=e.stack?.split('\n').find(x=>x.includes('restricted-deletes.mjs'))}
    record(result);
  }
  const simple=async(kind,t,pk,make,block)=>{
    const url=base+kind+'/';
    await run(url+'[id]',async(del,guard)=>{
      const id=await make(),linked=await make();
      await block(linked);
      const snapshot=await row(t,pk,linked);
      await guard(url+id);
      await del(url+linked,409);assert.deepEqual(await row(t,pk,linked),snapshot);
      const d=await del(url+id,200);assert.deepEqual(d.ids,[id]);
      await absent(t,pk,id);await present(t,pk,linked);await del(url+id,404);
      return {linkedPreserved:true,removed:1,repeat:404};
    });
  };
  const ticket=()=>seed('ticket_categories',{name:name(),email:'help@qa.invalid'});
  const sub=()=>seed('interest_sub_categories',{name:name(),interest_category_id:f.interestCategory});
  const linkSub=id=>seed('buyerinterests',{buyer_id:f.buyer,core_activity_id:f.interestCategory,activity_id:id});
  const linkTicket=id=>seed('tickets',{ticket_id:name(),title:'QA ticket',category:id,user_id:f.buyer,email:'qa@qa.invalid'});
  await simple('faqs/categories','faqcategories','faqcategory_id',()=>seed('faqcategories',{name:name()}),
    id=>seed('faqs',{category:id,title:name(),description:'QA FAQ',is_delete:1}));
  await simple('interest-subcategories','interest_sub_categories','interest_sub_category_id',sub,linkSub);
  await simple('ticket-categories','ticket_categories','ticket_category_id',ticket,linkTicket);
  await simple('registrations','registrations','registration_id',()=>seed('registrations',{name:name(),email:name()+'@qa.invalid',state:f.state,city:f.city}),
    id=>seed('registration_histories',{user_id:String(id),newsLatter_id:'1'}));
  await run(base+'email-templates/[id]',async(del,guard)=>{
    const url=base+'email-templates/';
    const make=()=>seed('emails',{title:name(),subject:name(),message:'QA'});
    const id=await make(),linked=await make(),other=await make();
    await seed('seller_mail_histories',{user_id:f.seller,email_id:linked,mail_template_id:other,is_sent:1});
    await guard(url+id);
    for(const k of [67,linked,other]){await del(url+k,409);await present('emails','email_id',k)}
    await del(url+id,200);await absent('emails','email_id',id);await del(url+id,404);
    return {systemTemplatePreserved:true,bothHistoryColumnsChecked:true,removed:1};
  });
  for(const [kind,t,pk,make,link] of [
    ['ticket-categories','ticket_categories','ticket_category_id',ticket,id=>seed('roles',{name:name(),ticket_category:id})],
    ['interest-subcategories','interest_sub_categories','interest_sub_category_id',sub,linkSub]
  ])await run(base+kind+'/delete-selected',async(del,guard)=>{
    const url=base+kind+'/delete-selected',a=await make(),b=await make(),linked=await make();
    await link(linked);
    await guard(url,{ids:[a,b]});
    if(kind==='ticket-categories'){
      if(!await row(t,pk,1))await seed(t,{ticket_category_id:1,name:name(),email:'default@qa.invalid'});
      await del(base+kind+'/1',409);
      await del(url,409,{ids:[a,1]});
      await present(t,pk,1);await present(t,pk,a);
      await del(base+kind+'/'+f.ticketCategory,409);
    }
    for(const ids of [[],[a,a],[a,0],[a,'1x'],Array.from({length:101},(_,i)=>i+1)])await del(url,400,{ids});
    await del(url,404,{ids:[a,2147483647]});
    await del(url,409,{ids:[a,linked]});
    for(const id of [a,b,linked])await present(t,pk,id);
    const d=await del(url,200,{ids:[b,a]});assert.equal(d.deleted,2);
    await absent(t,pk,a);await absent(t,pk,b);await present(t,pk,linked);
    return {invalidRejected:true,missingAndLinkedBatchesRolledBack:true,removed:2};
  });
  await run(base+'interest-categories/[id]',async(del,guard)=>{
    const url=base+'interest-categories/',file=await image('interest_category');
    const make=()=>seed('interest_categories',{name:name(),color:'#123456',file_id:file.id});
    const id=await make(),other=await make();
    await guard(url+id);
    await del(url+f.interestCategory,409);
    await del(url+id,409);await intact(file);await present('interest_categories','interest_category_id',id);
    await sql('UPDATE interest_categories SET file_id=0 WHERE interest_category_id=?',[other]);
    await del(url+id,200);await absent('interest_categories','interest_category_id',id);await gone(file);
    await present('interest_categories','interest_category_id',other);
    return {childrenProtected:true,sharedImageProtected:true,ownedImageRemoved:true};
  });
  await run(base+'seo-pages/[id]',async(del,guard)=>{
    const url=base+'seo-pages/',file=await image('seo');
    const make=meta_image=>seed('seo_pages',{title:name(),slug:name(),meta_image});
    const id=await make(file.file),other=await make(file.file),unsafe=await make('upload/seo/../unowned.png');
    await guard(url+id);
    await del(url+unsafe,409);await present('seo_pages','seo_page_id',unsafe);
    await del(url+id,409);await intact(file);
    await sql("UPDATE seo_pages SET meta_image='' WHERE seo_page_id=?",[other]);
    const concurrent=await Promise.all([1,2].map(()=>s.request('DELETE',url+id,undefined,auth)));
    const statuses=concurrent.map(x=>x.status).sort();
    assert.deepEqual(statuses,[200,404]);
    await absent('seo_pages','seo_page_id',id);await gone(file);
    return {unsafePathRejected:true,sharedFilePreserved:true,ownedFileRemoved:true,concurrentStatuses:statuses};
  });
  const audience=await seed('user_category',{name:name(),status:1});
  async function newsletter(){
    const data=new FormData();
    for(const [k,v] of Object.entries({title:name(),subject:'QA',description:'QA only',user_type:audience}))data.append(k,String(v));
    for(let i=0;i<2;i++)data.append('files',new Blob([png],{type:'image/png'}),'qa.png');
    const response=await s.request('POST',letters,data,{...auth,authorization:'Bearer '+s.restricted.token});
    assert.equal(response.status,201);
    const id=response.data.id,files=response.data.images.map(x=>({...x,full:path.join(s.dir,'qa','newsletters',path.basename(x.file))}));
    assert.equal(files.length,2);
    for(const x of files)await intact(x);
    return {id,files,url:letters+'/'+id};
  }
  await run(letters+'/[id]/images/[imageId]',async(del,guard)=>{
    const n=await newsletter(),other=await newsletter(),[a,b]=n.files;
    const url=n.url+'/images/'+a.id;
    await guard(url);
    await del(n.url+'/images/'+other.files[0].id,404);
    await del(n.url+'/images/invalid',400);
    await intact(other.files[0]);
    const original=(await row('news_latters','newsletter_id',other.id)).attachment;
    await sql('UPDATE news_latters SET attachment=? WHERE newsletter_id=?',[original+','+a.id,other.id]);
    await del(url,409);await intact(a);
    assert.equal((await row('news_latters','newsletter_id',n.id)).attachment,[a.id,b.id].join(','));
    await sql('UPDATE news_latters SET attachment=? WHERE newsletter_id=?',[original,other.id]);
    const d=await del(url,200);assert.equal(d.imageId,a.id);
    await gone(a);await intact(b);
    assert.equal((await row('news_latters','newsletter_id',n.id)).attachment,String(b.id));
    assert.equal((await row('news_latters','newsletter_id',other.id)).attachment,original);
    await del(url,404);
    return {wrongParentDenied:true,sharedImageDenied:true,onlyRequestedImageRemoved:true,otherAttachmentsPreserved:true};
  });
  await run(letters+'/[id]',async(del,guard)=>{
    const n=await newsletter(),[a,b]=n.files,linked=await newsletter();
    await guard(n.url);
    await seed('news_latter_histories',{user_id:String(f.seller),newsLatter_id:String(linked.id)});
    await del(linked.url,409);await present('news_latters','newsletter_id',linked.id);
    await intact(linked.files[0]);
    // Fail after staging the first attachment and deleting its metadata.
    await fs.rename(b.full,b.full+'.held');
    try{
      await del(n.url,409);
      await intact(a);await present('upload_images','upload_image_id',b.id);
      assert.equal((await row('news_latters','newsletter_id',n.id)).attachment,[a.id,b.id].join(','));
    }finally{await fs.rename(b.full+'.held',b.full)}
    await del(n.url,200);await absent('news_latters','newsletter_id',n.id);await gone(a);await gone(b);
    await del(n.url,404);
    return {deliveryHistoryProtected:true,midDeleteRollbackRestoredRowMetadataAndBytes:true,removedImages:2};
  });
  await run('/v2/api/sellers/[id]',async(del,guard)=>{
    const url='/v2/api/sellers/',profile=await image('users'),logo=await image('users');
    const company=await seed('company_info',{organization_name:name(),organization_slug:name(),company_email:name()+'@qa.invalid',company_logo:logo.id,company_video_second:''});
    const make=()=>seed('users',{fname:'QA',lname:'Seller',email:name()+'@qa.invalid',company_id:company,is_seller:1,is_admin:0,file_id:profile.id,company_file_id:logo.id});
    const id=await make(),other=await make();
    await guard(url+id);
    await del(url+f.buyer,404);await present('users','user_id',f.buyer);
    await del(url+f.seller,409);await present('users','user_id',f.seller);
    await del(url+id,409);await present('company_info','company_id',company);
    await sql('UPDATE users SET company_id=0,file_id=0,company_file_id=0 WHERE user_id=?',[other]);
    const history=await seed('registration_histories',{user_id:String(id),newsLatter_id:'1'});
    await del(url+id,409);await present('users','user_id',id);
    await sql('DELETE FROM registration_histories WHERE registration_history_id=?',[history]);
    const alias=await seed('interest_categories',{name:name(),color:'#123456',file_id:logo.id});
    await del(url+id,409);await intact(profile);await intact(logo);
    await present('users','user_id',id);await present('company_info','company_id',company);
    await sql('UPDATE interest_categories SET file_id=0 WHERE interest_category_id=?',[alias]);
    const role=await row('roles','role_id',f.role);
    await sql("UPDATE roles SET name='restricted' WHERE role_id=?",[f.role]);
    try{await del(url+id,403)}finally{await sql('UPDATE roles SET name=? WHERE role_id=?',[role.name,f.role])}
    await present('users','user_id',id);
    await del(url+id,200);await absent('users','user_id',id);await absent('company_info','company_id',company);
    await gone(profile);await gone(logo);await present('users','user_id',other);
    await del(url+id,404);
    return {buyerProtected:true,linkedSellerProtected:true,ambiguousHistoryPreserved:true,sharedCompanyProtected:true,sharedMediaRollback:true,roleRechecked:true,exclusiveCompanyAndTwoOwnedFilesRemoved:true};
  });
  report.smtpCaptures=s.smtp.messages.length;
  report.pendingFiles=await fs.readdir(path.join(s.dir,'qa','pending'));
  assert.equal(report.smtpCaptures,0);assert.deepEqual(report.pendingFiles,[]);

}
