import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {signIn} from './auth.mjs';

export async function check(s,record,report){
  const f=s.fixtures,admin=await signIn(s,'admin'),token=s.restricted.token;
  const proof={'x-sourceindia-qa-token':token,authorization:'Bearer '+token};
  const auth={...admin,...proof};
  const sql=async(q,a=[])=>(await s.db.execute(q,a))[0];
  const one=async(q,a=[])=>{const rows=await sql(q,a);assert.equal(rows.length,1);return rows[0]};
  const png=await sharp({create:{width:4,height:3,channels:3,background:'red'}}).png().toBuffer();
  const blue=await sharp({create:{width:3,height:4,channels:3,background:'blue'}}).png().toBuffer();
  const broken=png.subarray(0,16);
  function form(fields,images=[png],key='file'){
    const data=new FormData();
    for(const [k,v] of Object.entries(fields))data.append(k,String(v));
    for(const bytes of images)data.append(key,new Blob([bytes],{type:'image/png'}),'sample.png');
    return data;
  }
  const news=(fields,images=[png])=>form(fields,images,'files');
  const counts=()=>one('SELECT (SELECT COUNT(*) FROM upload_images) images,(SELECT COUNT(*) FROM items) items,(SELECT COUNT(*) FROM item_subcategory) subs,(SELECT COUNT(*) FROM product_keywords) keywords,(SELECT COUNT(*) FROM news_latters) letters');
  const media=async(id,kind,bytes)=>{
    const image=await one('SELECT uuid,file FROM upload_images WHERE upload_image_id=?',[id]);
    assert.equal(image.file,'upload/'+kind+'/'+image.uuid+'.png');
    const file=kind==='newsletters'?path.join(s.dir,'qa','newsletters',path.basename(image.file)):path.join(s.dir,'public',image.file);
    assert.deepEqual(await fs.readFile(file),bytes);return file;
  };
  async function run(key,test){
    const row={key,status:'FAIL',requests:[]};
    const call=async(method,url,expected,body,headers=auth)=>{
      const r=await s.request(method,url,body,headers);
      row.requests.push({method,url,status:r.status});
      assert.ok([expected].flat().includes(r.status),method+' '+url+' expected '+expected+', got '+r.status+' '+String(r.data?.message??r.data?.error??'').slice(0,110));
      return r.data;
    };
    const guard=async(method,url,body)=>{
      const before=await counts();
      await call(method,url,[401,403],body,proof);
      await call(method,url,403,body,{...auth,origin:'https://other.invalid','sec-fetch-site':'cross-site'});
      await call(method,url,403,body,{...auth,'x-sourceindia-qa-token':'wrong'});
      assert.deepEqual(await counts(),before);
    };
    try{row.evidence=await test(call,guard);row.status='PASS';row.detail='Authenticated HTTP and independent database and media assertions passed.'}
    catch(e){row.detail=String(e.message).slice(0,350);row.line=e.stack?.split('\n').find(x=>x.includes('restricted-uploads.mjs'))}
    record(row);
  }
  const cat='/v2/api/categories',sub='/v2/api/item_sub_category',items='/v2/api/items',letters='/admin/api/local/newsletter-circulars';
  const createCategory=async(call,name)=>{
    const d=await call('POST',cat,201,form({name,status:1,top_category:0}));
    const id=d.categories.id;
    const row=await one('SELECT name,cat_file_id FROM categories WHERE category_id=?',[id]);
    assert.equal(row.name,name);
    const file=await media(row.cat_file_id,'category',png);
    return {id,image:row.cat_file_id,file,url:cat+'/'+id};
  };
  await run('PUT '+cat+'/[id]',async(call,guard)=>{
    const c=await createCategory(call,'QA rename original');
    const body={name:'QA Renamed Category',status:1,top_category:1};
    await guard('PUT',c.url,body);
    const conflict=(await one('SELECT name FROM sub_categories WHERE sub_category_id=?',[f.subcategory])).name;
    await call('PUT',c.url,400,{name:conflict,top_category:1});
    const log=await one("SELECT conflict_module,conflict_flow FROM category_conflict_logs WHERE source_module='Category' AND conflict_name=?",[conflict]);
    assert.equal(log.conflict_module,'Sub Category');assert.equal(log.conflict_flow,'Category | Sub Category | Item Category | Item Sub Category');
    assert.deepEqual(await one('SELECT name,top_category FROM categories WHERE category_id=?',[c.id]),{name:'QA rename original',top_category:0});
    await call('PUT',c.url,200,body);
    const saved=await one('SELECT name,slug,top_category,cat_file_id FROM categories WHERE category_id=?',[c.id]);
    assert.deepEqual(saved,{name:body.name,slug:'qa-renamed-category',top_category:1,cat_file_id:c.image});
    assert.equal((await call('GET',c.url,200)).name,body.name);
    assert.deepEqual(await fs.readFile(c.file),png);
    return {conflictLogged:true,rejectionPreservedRow:true,slug:saved.slug,imagePreserved:true};
  });
  await run('DELETE '+cat+'/[id]',async(call,guard)=>{
    const c=await createCategory(call,'QA removable');
    await guard('DELETE',c.url);
    await call('DELETE',cat+'/'+f.category,409);
    const shared=await s.seedFixture('categories',{name:'QA shared owner',slug:'qa-shared-owner',cat_file_id:c.image});
    await call('DELETE',c.url,409);
    await media(c.image,'category',png);
    await sql('UPDATE categories SET cat_file_id=0 WHERE category_id=?',[shared]);
    const original=await one('SELECT file FROM upload_images WHERE upload_image_id=?',[c.image]);
    await sql("UPDATE upload_images SET file='upload/category/../unowned.png' WHERE upload_image_id=?",[c.image]);
    await call('DELETE',c.url,409);
    assert.deepEqual(await fs.readFile(c.file),png);
    await sql('UPDATE upload_images SET file=? WHERE upload_image_id=?',[original.file,c.image]);
    await call('DELETE',c.url,200);
    assert.equal((await sql('SELECT 1 FROM categories WHERE category_id=?',[c.id])).length,0);
    assert.equal((await sql('SELECT 1 FROM upload_images WHERE upload_image_id=?',[c.image])).length,0);
    await assert.rejects(fs.stat(c.file),{code:'ENOENT'});
    assert.deepEqual(await fs.readdir(path.join(s.dir,'qa','pending')),[]);
    await call('DELETE',c.url,404);
    return {linkedDenied:true,sharedDenied:true,unsafePathDenied:true,categoryAndOwnedImageRemoved:true,stagingEmpty:true};
  });
  const parents={category_id:f.category,subcategory_id:f.subcategory,item_category_id:f.itemCategory};
  let createdSub;
  await run('POST '+sub,async(call,guard)=>{
    const body={...parents,name:'QA New Subtype',status:1};
    await guard('POST',sub,form(body));
    const before=await counts();
    await call('POST',sub,400,form(body,[broken]));
    await call('POST',sub,422,form({...body,item_category_id:99999999}));
    const conflict=(await one('SELECT name FROM categories WHERE category_id=?',[f.category])).name;
    await call('POST',sub,400,form({...body,name:conflict}));
    await one("SELECT 1 FROM category_conflict_logs WHERE source_module='Item Sub Category' AND conflict_module='Category' AND conflict_name=?",[conflict]);
    assert.deepEqual(await counts(),before);
    const d=await call('POST',sub,201,form(body));
    createdSub=d.itemSubCategory.id;
    const saved=await one('SELECT * FROM item_subcategory WHERE item_subcategory_id=?',[createdSub]);
    for(const [k,v] of Object.entries(body))assert.equal(saved[k],v);
    assert.equal(saved.slug,'qa-new-subtype');
    await media(saved.file_id,'item_sub_category',png);
    const keyword=await one('SELECT product_keyword_id AS id,name,status,is_main FROM product_keywords WHERE item_subcategory_id=?',[createdSub]);
    assert.deepEqual(keyword,{id:d.productKeyword.id,name:body.name,status:1,is_main:1});
    const after=await counts();
    await call('POST',sub,400,form(body));
    assert.deepEqual(await counts(),after);
    const inactive=await call('POST',sub,201,form({...body,name:'QA Inactive Subtype',status:0}));
    assert.equal((await one('SELECT status FROM product_keywords WHERE item_subcategory_id=? AND is_main=1',[inactive.itemSubCategory.id])).status,0);
    return {imageBytesMatched:true,parentsMatched:true,conflictLogged:true,duplicatePreservedCounts:true,activeAndInactiveMainKeywords:true};
  });
  await run('POST '+items,async(call,guard)=>{
    const body={...parents,item_sub_category_id:createdSub??f.itemSubcategory,name:'QA New Item',status:1};
    await guard('POST',items,form(body));
    const before=await counts();
    await call('POST',items,400,form(body,[broken]));
    await call('POST',items,400,form(body,[]));
    await call('POST',items,422,form({...body,subcategory_id:99999999}));
    assert.deepEqual(await counts(),before);
    const result=await call('POST',items,201,form(body,[blue]));
    const saved=await one('SELECT * FROM items WHERE item_id=?',[result.items.id]);
    for(const [k,v] of Object.entries(body))assert.equal(saved[k],v);
    assert.equal(saved.slug,'qa-new-item');
    await media(saved.file_id,'items',blue);
    const after=await counts();
    await call('POST',items,409,form(body));
    assert.deepEqual(await counts(),after);
    return {imageBytesMatched:true,hierarchyMatched:true,slug:saved.slug,duplicatePreservedCounts:true};
  });
  const audience=await s.seedFixture('user_category',{name:'QA audience',status:1});
  const body={title:'QA circular',subject:'QA subject',description:'QA newsletter body',user_type:audience};
  let letter;
  await run('POST '+letters,async(call,guard)=>{
    await guard('POST',letters,news(body));
    const before=await counts();
    await call('POST',letters,400,news(body,[png,broken]));
    await call('POST',letters,422,news({...body,user_type:99999999}));
    assert.deepEqual(await counts(),before);
    // Force a storage failure after the newsletter insert. Only the temporary
    // sandbox is involved. The parent row must be rolled back.
    const root=path.join(s.dir,'qa','newsletters');
    await fs.mkdir(path.dirname(root),{recursive:true});
    await fs.writeFile(root,'QA storage obstruction',{flag:'wx'});
    try{await call('POST',letters,409,news(body))}finally{await fs.unlink(root)}
    assert.deepEqual(await counts(),before);
    const d=await call('POST',letters,201,news(body,[png,blue]));
    letter=d.id;
    const saved=await one('SELECT * FROM news_latters WHERE newsletter_id=?',[letter]);
    for(const [k,v] of Object.entries(body))assert.equal(saved[k],v);
    const ids=saved.attachment.split(',').map(Number);
    assert.deepEqual(ids,d.images.map(x=>x.id));assert.equal(ids.length,2);
    await media(ids[0],'newsletters',png);await media(ids[1],'newsletters',blue);
    const read=await call('GET',letters+'/'+letter,200);
    assert.equal(read.item.images.length,2);
    return {attachments:2,bytesMatched:true,adminReadback:true,failedStorageRolledBack:true};
  });
  await run('POST '+letters+'/[id]/images',async(call,guard)=>{
    const id=letter??await s.seedFixture('news_latters',{...body,attachment:''});
    const other=await s.seedFixture('news_latters',{...body,title:'Untouched circular',attachment:''});
    const url=letters+'/'+id+'/images';
    const read=async key=>(await one('SELECT attachment FROM news_latters WHERE newsletter_id=?',[key])).attachment;
    const old=await read(id),before=await counts();
    await guard('POST',url,news({}));
    await call('POST',letters+'/99999999/images',404,news({}));
    await call('POST',url,400,news({newsletter_id:other}));
    await call('POST',url,400,news({},[png,broken]));
    await call('POST',url,400,news({},[]));
    await sql('UPDATE news_latters SET is_delete=1 WHERE newsletter_id=?',[other]);
    await call('POST',letters+'/'+other+'/images',404,news({}));
    assert.equal(await read(id),old);assert.deepEqual(await counts(),before);
    const [a,b]=await Promise.all([call('POST',url,200,news({},[png])),call('POST',url,200,news({},[blue]))]);
    const ids=(await read(id)).split(',').map(Number),prior=old?old.split(',').map(Number):[];
    assert.deepEqual(ids.slice(0,prior.length),prior);
    assert.deepEqual(ids.slice(prior.length).sort(),[a.images[0].id,b.images[0].id].sort());
    assert.equal(new Set(ids).size,ids.length);
    await media(a.images[0].id,'newsletters',png);await media(b.images[0].id,'newsletters',blue);
    assert.equal(await read(other),'');
    assert.equal((await call('GET',letters+'/'+id,200)).item.images.length,ids.length);
    assert.equal((await fs.readdir(path.join(s.dir,'qa','newsletters'))).length,ids.length);
    return {parallelAppends:2,totalAttachments:ids.length,existingPreserved:true,otherParentUnchanged:true,bytesMatched:true};
  });
  report.smtpCaptures=s.smtp.messages.length;
  assert.equal(report.smtpCaptures,0);
}
