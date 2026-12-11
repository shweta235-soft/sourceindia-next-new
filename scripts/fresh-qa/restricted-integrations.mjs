import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {signIn} from './auth.mjs';

export async function check(s,record,report){
 const {id,token,port,paths,name}=s.integrations,f=s.fixtures;
 const sql=async(q,args=[])=>(await s.db.execute(q,args))[0];
 async function schema(){
   const rows=await sql('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME');
   const digest=createHash('sha256');
   for(const {TABLE_NAME:t} of rows){
     assert.match(t,/^\w+$/);
     digest.update((await sql('SHOW CREATE TABLE `'+t+'`'))[0]['Create Table'].replace(/ AUTO_INCREMENT=\d+/g,''));
   }
   return digest.digest('hex');
 }
 report.before=await schema();
 const admin=await signIn(s,'admin'),buyer=await signIn(s,'buyer');
 const proof={'x-sourceindia-qa-token':token},auth={...admin,...proof};
 let evidence=[];
 async function test(key,detail,run){
   evidence=[];
   try{await run();record({key,status:'PASS',scope:'isolated only',detail,evidence})}
   catch(e){record({key,status:'FAIL',detail:String(e.message).slice(0,200),evidence})}
 }
 async function call(method,url,status,h=auth,body){
   const r=await s.request(method,url,body,h);
   evidence.push({method,url,status:r.status,expected:status});
   assert.equal(r.status,status,method+' '+url+' expected '+status+' got '+r.status+' '+String(r.data?.message??r.data?.error??'').slice(0,100));
   return r;
 }
 await test('GET /v2/api/location/pincode/[pin]','Local TLS provider only. Invalid input, upstream failure, malformed JSON, redirect and wrong shape checked.',async()=>{
   const p='/v2/api/location/pincode/';
   await call('GET',p+'123',400,{});
   const r=await call('GET',p+'452001',200,{});
   assert.equal(r.headers.get('x-sourceindia-postal-source'),'isolated-fixture');
   assert.equal(r.data[0].PostOffice[0].Name,'QA Office');
   for(const n of [2,3,4,5])await call('GET',p+'45200'+n,502,{});
   assert.deepEqual(paths,[1,2,3,4,5].map(n=>'/pincode/45200'+n));
   report.postalRequests=paths;
 });
 const file=path.join(s.dir,'qa','company-export.json');
 await fs.mkdir(path.dirname(file),{recursive:true});
 const extra=await s.seedFixture('categories',{name:'QA Extra',slug:'qa-extra'});
 const company=await s.seedFixture('company_info',{organization_name:'Unrelated QA seller',organization_slug:'unrelated-qa-seller',company_email:'other@qa.invalid',is_company:1,is_verified:1,membership_plan:f.plan});
 const other=await s.seedFixture('users',{fname:'Unrelated',email:'other@qa.invalid',mobile:'9000000097',company_id:company,is_seller:1});
 await sql('INSERT INTO seller_categories(uuid,user_id,category_id,subcategory_id,created_at,updated_at) VALUES(UUID(),?,?,NULL,NOW(),NOW())',[other,extra]);
 const rows=()=>sql('SELECT uuid,user_id,category_id,subcategory_id FROM seller_categories ORDER BY user_id,category_id,subcategory_id,uuid');
 for(const alias of ['users','signup']){
   const url='/v2/api/'+alias+'/insert-from-company';
   await test('GET '+url,'Private export preview, stale approval rejection, row preservation and replay verified. Historical source still unavailable.',async()=>{
     const header={'x-sourceindia-qa-import':'company-export'},h={...auth,...header};
     const old=await rows(),others=rs=>rs.filter(x=>Number(x.user_id)!==Number(f.seller));
     assert.ok(others(old).length>0);
     const entry={company_id:Number(f.sellerCompany),category_sell:alias==='users'?[f.category,f.category,extra].join(','):String(extra),sub_category:alias==='users'?String(f.subcategory):''};
     const save=(companies,database=name)=>fs.writeFile(file,JSON.stringify({database,companies}));
     await save([entry]);
     await call('GET',url,401,{...proof,...header});
     await call('GET',url,401,{...buyer,...proof,...header});
     await call('GET',url,403,{...admin,...header});
     await call('GET',url,403,{...h,origin:'https://invalid.example'});
     assert.equal((await call('GET',url,409,auth)).data.code,'LEGACY_COMPANY_CATEGORY_COLUMNS_ABSENT');
     await save([entry],'wrong');await call('GET',url,422,h);
     await save([entry,entry]);await call('GET',url,422,h);
     await save([{...entry,category_sell:''}]);await call('GET',url,422,h);
     await save([{...entry,category_sell:extra+',,'+extra}]);await call('GET',url,422,h);
     await save([entry,{...entry,company_id:999999}]);await call('GET',url,409,h);
     await save([{...entry,category_sell:String(extra),sub_category:String(f.subcategory)}]);await call('GET',url,422,h);
     await save([{...entry,category_sell:'999999'}]);await call('GET',url,422,h);
     await save([entry,{company_id:company,category_sell:'999999',sub_category:''}]);
     await call('GET',url,422,h);
     await save([entry]);
     const secondSeller=await s.seedFixture('users',{fname:'Ambiguous',email:alias+'-ambiguous@qa.invalid',
       mobile:alias==='users'?'9000000095':'9000000096',company_id:f.sellerCompany,is_seller:1});
     try{await call('GET',url,409,h)}finally{await sql('UPDATE users SET is_delete=1 WHERE user_id=?',[secondSeller])}
     await sql('UPDATE categories SET status=0 WHERE category_id=?',[extra]);
     try{await call('GET',url,422,h)}finally{await sql('UPDATE categories SET status=1 WHERE category_id=?',[extra])}
     assert.deepEqual(await rows(),old);
     const preview=async()=>(await call('GET',url,200,{...h,'x-sourceindia-qa-preview':'1'})).data;
     const apply=digest=>({...h,'x-sourceindia-qa-apply':digest});
     const plan=await preview();
     assert.equal(plan.preview,true);assert.equal(plan.changed,1);
     assert.match(plan.digest,/^[a-f0-9]{64}$/);
     assert.equal(plan.plan.length,1);
     const diff=plan.plan[0];
     assert.equal(diff.uid,Number(f.seller));assert.equal(diff.companyId,Number(f.sellerCompany));
     assert.equal(diff.add.length,alias==='users'?2:0);
     assert.equal(diff.remove.length,alias==='users'?0:1);
     assert.equal(diff.keep.length,alias==='users'?0:1);
     assert.equal((await call('GET',url,409,h)).data.code,'IMPORT_PREVIEW_REQUIRED');
     await save([{...entry,category_sell:String(f.category),sub_category:''}]);
     await call('GET',url,409,apply(plan.digest));
     await save([entry]);
     const [temporary]=await s.db.execute('INSERT INTO seller_categories(uuid,user_id,category_id,subcategory_id,created_at,updated_at) VALUES(UUID(),?,?,NULL,NOW(),NOW())',[f.seller,f.category]);
     try{await call('GET',url,409,apply(plan.digest))}
     finally{await sql('DELETE FROM seller_categories WHERE seller_category_id=? AND user_id=?',[temporary.insertId,f.seller])}
     assert.deepEqual(await rows(),old);
     const result=(await call('GET',url,200,apply(plan.digest))).data;
     assert.deepEqual(result,{success:true,source:'isolated-company-export',sellers:1,changed:1});
     const after=await rows();
     assert.deepEqual(others(after),others(old));
     for(const kept of diff.keep)assert.ok(after.some(r=>r.uuid===kept.uuid),'Existing mapping UUID changed');
     const actual=after.filter(x=>Number(x.user_id)===Number(f.seller)).map(x=>[Number(x.category_id),x.subcategory_id===null?null:Number(x.subcategory_id)]);
     assert.deepEqual(actual,alias==='users'?[[Number(f.category),Number(f.subcategory)],[Number(extra),null]]:[[Number(extra),null]]);
     assert.equal((await call('GET',url,200,h)).data.changed,0);
     assert.deepEqual(await rows(),after);
     evidence.push({preview:{add:diff.add.length,remove:diff.remove.length,keep:diff.keep.length},
       staleApprovalRejected:true,retainedIdentitiesVerified:diff.keep.length,persistedPairs:actual,replayChanges:0,otherRowsPreserved:others(old).length});
   });
 }
 const base='/v2/api/qa-legacy/ticket_categories',url=base+'/'+id;
 const row=async n=>(await sql('SELECT name,email,status FROM ticket_categories WHERE ticket_category_id=?',[n]))[0];
 const bridge=(method,detail,run)=>test(method+' /v2/api/[...legacy]',detail,async()=>{
   const target=method==='POST'?base:method==='PATCH'?url+'/status':url;
   await call(method,target,401,proof);
   await call(method,target,401,{...buyer,...proof});
   await call(method,target,403,admin);
   await call(method,target,403,{...admin,'x-sourceindia-qa-token':'0'.repeat(token.length)});
   await call(method,target,403,{...auth,origin:'https://invalid.example'});
   await run(target);
 });
 await bridge('GET','Real Express ticket category matched SQL. Unrelated paths and direct private listener denied.',async()=>{
   await call('GET',base+'/1',404);
   const r=await call('GET',url,200);
   assert.equal(r.data.name,(await row(id)).name);
   assert.equal(Number(r.data.id),Number(id));
   const direct=await fetch('http://127.0.0.1:'+port+'/v2/api/ticket_categories/'+id);
   assert.equal(direct.status,403);
 });
 await bridge('HEAD','JSON metadata and empty body',async()=>{
   const get=await call('GET',url,200),r=await call('HEAD',url,200);
   const length=r.headers.get('content-length'),etag=r.headers.get('etag');
   evidence.push({headBytes:r.bodyBytes,getBytes:get.bodyBytes,length,etagMatches:!!etag&&etag===get.headers.get('etag')});
   assert.equal(r.bodyBytes,0);assert.ok(get.bodyBytes>0);
   assert.equal(r.headers.get('content-type'),get.headers.get('content-type'));
   assert.match(r.headers.get('content-type'),/json/);
   assert.equal(r.headers.get('cache-control'),'no-store');
   if(get.headers.has('etag'))assert.equal(etag,get.headers.get('etag'));
   // RFC 9110 sections 9.3.2 and 8.6 permit omission. A supplied length must match GET.
   if(length!==null)assert.equal(Number(length),get.bodyBytes);
 });
 await bridge('OPTIONS','Express CORS method advertisement',async()=>{
   const r=await call('OPTIONS',url,204);
   const methods=r.headers.get('access-control-allow-methods').split(/,\s*/);
   for(const m of ['GET','HEAD','PUT','PATCH','POST','DELETE'])assert.ok(methods.includes(m));
 });
 const data={name:'QA new',email:'new@qa.invalid',status:1};
 await bridge('POST','Created category verified in SQL',async p=>{
   const r=await call('POST',p,201,auth,data);
   assert.deepEqual(await row(r.data.ticketCategory.id),data);
 });
 await bridge('PUT','Updated category verified in SQL',async p=>{
   const update={...data,name:'QA renamed',email:'renamed@qa.invalid'};
   const r=await call('PUT',p,200,auth,update);
   assert.equal(r.data.ticketCategory.name,update.name);assert.deepEqual(await row(id),update);
 });
 await bridge('PATCH','Status change verified in SQL',async p=>{
   await call('PATCH',p,400,auth,{status:9});
   assert.equal((await row(id)).status,1);
   await call('PATCH',p,200,auth,{status:0});
   assert.equal((await row(id)).status,0);
 });
 await bridge('DELETE','Confirmation and linked role enforced. Unlinked QA row removed and subsequent GET returned 404.',async p=>{
   const h={...auth,'x-sourceindia-confirm-delete':'permanent'};
   await call('DELETE',p,403);
   const role=await s.seedFixture('roles',{name:'QA dependency',ticket_category:id});
   await call('DELETE',p,409,h);assert.ok(await row(id));
   await sql('UPDATE roles SET ticket_category=? WHERE role_id=?',[f.ticketCategory,role]);
   await call('DELETE',p,200,h);assert.equal(await row(id),undefined);
   await call('GET',p,404);
   await call('HEAD',p,404);
 });
 report.after=await schema();assert.equal(report.after,report.before);
 report.smtpCaptures=s.smtp.messages.length;assert.equal(report.smtpCaptures,0);
}
