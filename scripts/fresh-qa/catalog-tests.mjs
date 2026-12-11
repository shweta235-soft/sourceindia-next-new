import fs from 'node:fs/promises';
import path from 'node:path';
import {insist,signIn} from './auth.mjs';
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2sAAAAASUVORK5CYII=','base64');
export function multipart(fields,file=true){const body=new FormData();for(const [k,v] of Object.entries(fields))body.append(k,String(v));if(file)body.append('file',new Blob([PNG],{type:'image/png'}),'qa.png');return body;}
export function catalogSpecs(f){const hierarchy={category_id:f.category,subcategory_id:f.subcategory};return [
 {module:'categories',table:'categories',pk:'category_id',fields:{top_category:0,status:1},upload:true,asset:'cat_file_id',soft:true,category:true},
 {module:'sub_categories',table:'sub_categories',pk:'sub_category_id',fields:{category:f.category,status:1},upload:true,updateForm:true,asset:'file_id',soft:true},
 {module:'item_category',table:'item_category',pk:'item_category_id',fields:{...hierarchy,status:1},soft:true},
 {module:'item_sub_category',table:'item_subcategory',pk:'item_subcategory_id',fields:{...hierarchy,item_category_id:f.itemCategory,status:1},soft:true,upload:true,asset:'file_id'},
 {module:'items',table:'items',pk:'item_id',fields:{...hierarchy,item_category_id:f.itemCategory,item_sub_category_id:f.itemSubcategory,status:1},soft:true,upload:true,asset:'file_id',countKey:'items'},
 {module:'interest_categories',table:'interest_categories',pk:'interest_category_id',fields:{color:'#123456',status:1},upload:true,updateForm:true,asset:'file_id'},
 {module:'interest_sub_categories',table:'interest_sub_categories',pk:'interest_sub_category_id',fields:{interest_category_id:f.interestCategory,status:1}}
 ];}
export function catalogKeys(){return catalogSpecs({}).flatMap(c=>{const p='/v2/api/'+c.module;return ['POST '+p,'GET '+p,'GET '+p+'/[id]','GET '+p+'/count','GET '+p+'/server-side','PUT '+p+'/[id]','PATCH '+p+'/[id]/status','DELETE '+p+'/[id]',...(c.soft?['PATCH '+p+'/[id]/delete_status','DELETE '+p+'/delete-selected']:c.module==='interest_sub_categories'?['DELETE '+p+'/delete-selected']:[]),...(c.category?['PATCH '+p+'/[id]/category_status']:[])];});}
export async function testCatalog(s,inventory,results,log,signal){
 const keys=new Set(inventory.map(x=>x.key));const auth=await signIn(s,'admin');const f=s.fixtures;
 const sql=async(q,a=[])=>(await s.db.execute(q,a))[0];
 async function check(key,description,fn){if(!keys.has(key))return; if(signal?.aborted)throw Error('Cancelled');log(key+' | '+description);let c;try{const blocked=await fn();c=blocked?.blocked?{description,status:'BLOCKED',detail:blocked.blocked}:{description,status:'PASS'};}catch(e){c={description,status:'FAIL',detail:String(e.message).slice(0,400)};}const old=results.get(key),cases=[...(old?.cases||[]),c];const problem=cases.find(x=>x.status==='FAIL')??cases.find(x=>x.status==='BLOCKED');results.set(key,{status:problem?.status??'PASS',detail:problem?.detail??description,cases});}
 const ok=(r,allowed=[200,201])=>insist(allowed.includes(r.status)&&r.data!==null,'HTTP '+r.status+'; '+String(r.data?.message??r.data?.error??'unexpected response').slice(0,250));
 const restriction=(r,module)=>{
  const message=r.data?.message??r.data?.error;
  if(module==='item_sub_category'&&r.status===501&&message==='Image-upload and product-keyword sync are required by the original create contract; native write intentionally disabled until these dependencies are implemented.')return {blocked:message};
  if(module==='items'&&r.status===422&&message==='Item image-upload create requires isolated QA storage; operation disabled.')return {blocked:message};
 };
 const reject=(r,allowed=[400,404,415,422])=>insist(allowed.includes(r.status),'Expected rejection, got HTTP '+r.status);
 const call=(m,p,b,a=auth)=>s.request(m,p,b,a);
 for(const c of catalogSpecs(f)){
 const p='/v2/api/'+c.module;if(!inventory.some(x=>x.url===p||x.url?.startsWith(p+'/')||x.key.endsWith(' '+p)||x.key.includes(' '+p+'/')))continue;const template=p+'/[id]',name=s.key+' '+c.module.replaceAll('_',' ')+' new',t='`'+c.table+'`',pk='`'+c.pk+'`';
 const get=async id=>(await sql('SELECT * FROM '+t+' WHERE '+pk+'=?',[id]))[0];
 const find=async n=>await sql('SELECT * FROM '+t+' WHERE name=?',[n]);
 const count=async()=>Number((await sql('SELECT COUNT(*) AS n FROM '+t+(c.soft?' WHERE is_delete=0':'')))[0].n);
 const fields=n=>({...c.fields,name:n});const createBody=n=>c.upload?multipart(fields(n)):fields(n);
 const seed=async n=>{const id=await s.seedFixture(c.table,{...fields(n),slug:n.toLowerCase().replace(/[^a-z0-9]+/g,'-'),file_id:0,cat_file_id:0});insist(Number.isSafeInteger(id)&&id>0,'Fixture insert failed');return id;};
 const asset=async row=>{if(!c.asset)return;const id=Number(row[c.asset]);insist(id>0,'Image metadata ID missing');const rows=await sql('SELECT file FROM upload_images WHERE upload_image_id=?',[id]);insist(rows.length===1&&typeof rows[0].file==='string'&&rows[0].file.length>0,'Image DB record missing');};
 let created;
 await check('POST '+p,'Anonymous create rejected without DB change',async()=>{const before=await count();reject(await call('POST',p,createBody(name+' anonymous'),{}),[401,403]);insist(await count()===before,'Anonymous request changed DB');});
 await check('POST '+p,'Invalid create rejected without DB change',async()=>{const before=await count();const r=await call('POST',p,createBody(''));const blocked=restriction(r,c.module);if(!blocked)reject(r);insist(await count()===before,'Invalid request changed DB');return blocked;});
 await check('POST '+p,'Create through API and verify DB fields'+(c.asset?' and image metadata':''),async()=>{const before=await count();const r=await call('POST',p,createBody(name));const blocked=restriction(r,c.module);if(blocked){insist(await count()===before,'Disabled create changed DB');return blocked;}ok(r,[201]);const rows=await find(name);insist(rows.length===1,'API did not create exactly one dummy');created=Number(rows[0][c.pk]);insist(created>0&&await count()===before+1,'DB count/ID mismatch');for(const [k,v] of Object.entries(fields(name)))insist(String(rows[0][k])===String(v),'DB field mismatch: '+k);await asset(rows[0]);});
 // A broken create must not prevent independent reads/updates/deletes from being tested.
 let id;try{id=created||await seed(name+' fixture');}catch(e){log(c.module+' fixture failed: '+e.message);continue;}const original=await get(id);if(!original){log(c.module+' fixture missing');continue;}const target=p+'/'+id;
 const matches=(r,n=original.name)=>Number(r?.id??r?.[c.pk])===id&&r?.name===n;
 await check('GET '+p,'List contains exact isolated fixture ID and name',async()=>{const r=await call('GET',p);ok(r);insist(Array.isArray(r.data)&&r.data.some(x=>matches(x)),'Dummy missing in list');});
 await check('GET '+template,'Detail matches database; absent ID rejected',async()=>{const r=await call('GET',target);ok(r);insist(matches(r.data),'Detail identity mismatch');const missing=Number((await sql('SELECT COALESCE(MAX('+pk+'),0)+1 AS n FROM '+t))[0].n);reject(await call('GET',p+'/'+missing),[400,404]);});
 await check('GET '+p+'/count','API count equals SQL count',async()=>{const r=await call('GET',p+'/count');ok(r);insist(Number(r.data[c.countKey||'total'])===await count(),'Count mismatch');});
 await check('GET '+p+'/server-side','Search exact dummy; check page length and identity',async()=>{const r=await call('GET',p+'/server-side?page=1&limit=10&sortBy=id&sort=ASC&getDeleted=false&search='+encodeURIComponent(original.name));ok(r);insist(Array.isArray(r.data.data)&&r.data.data.length<=10&&r.data.data.some(x=>matches(x)),'Filtered dummy missing');});
 const updated=original.name+' edit';const updateBody=c.updateForm?()=>multipart(fields(updated),false):()=>fields(updated);
 await check('PUT '+template,'Rename dummy through API and verify persisted fields',async()=>{reject(await call('PUT',target,updateBody(),{}),[401,403]);insist((await get(id)).name===original.name,'Anonymous update changed DB');const r=await call('PUT',target,updateBody());if(c.category&&r.status===501&&r.data?.message==='Category renaming requires verified cross-taxonomy conflict logging.'){insist((await get(id)).name===original.name,'Blocked rename changed DB');return {blocked:r.data.message};}ok(r);const row=await get(id);for(const [k,v] of Object.entries(fields(updated)))insist(String(row[k])===String(v),'Update field mismatch: '+k);});
 async function toggle(suffix,field,values){await check('PATCH '+template+'/'+suffix,'Reject anonymous/invalid; verify both '+field+' states',async()=>{const before=await get(id);reject(await call('PATCH',target+'/'+suffix,{[field]:values[0]},{}),[401,403]);reject(await call('PATCH',target+'/'+suffix,{[field]:2}));insist(String((await get(id))[field])===String(before[field]),'Rejected request changed DB');for(const value of values){ok(await call('PATCH',target+'/'+suffix,{[field]:value}));insist(Number((await get(id))[field])===value,'DB flag not persisted: '+field);}});}
 await toggle('status','status',[0,1]);if(c.category)await toggle('category_status','top_category',[1,0]);if(c.soft)await toggle('delete_status','is_delete',[1,0]);
 await check('DELETE '+template,'Delete dummy only; verify row and linked image metadata removed',async()=>{const before=await get(id);
 let ownedPath;
 if(c.module==='sub_categories'){
  insist(created,'Subcategory upload prerequisite failed');
  const [image]=await sql('SELECT file FROM upload_images WHERE upload_image_id=?',[before.file_id]);
  insist(/^upload\/sub_category\/[a-f0-9-]+\.png$/.test(image?.file),'Invalid subcategory image path');
  ownedPath=path.join(s.mediaDir,'sub_category',path.basename(image.file));
  insist((await fs.readFile(ownedPath)).equals(PNG),'Uploaded subcategory bytes differ');
  const shared=await seed(name+' shared');
  await sql('UPDATE sub_categories SET file_id=? WHERE sub_category_id=?',[before.file_id,shared]);
  ok(await call('DELETE',p+'/'+shared));
  insist(!await get(shared),'Shared subcategory remains');
  await asset(before);
  insist((await fs.readFile(ownedPath)).equals(PNG),'Shared image removed');
  const legacy=await seed(name+' legacy');
  const legacyName='legacy-'+legacy+'.png';
  const legacyPath=path.join(path.dirname(ownedPath),legacyName);
  await fs.writeFile(legacyPath,PNG,{flag:'wx'});
  const legacyId=await s.seedFixture('upload_images',{file:'upload/sub_category/'+legacyName});
  await sql('UPDATE sub_categories SET file_id=? WHERE sub_category_id=?',[legacyId,legacy]);
  ok(await call('DELETE',p+'/'+legacy));
  insist(!await get(legacy),'Legacy subcategory remains');
  await asset({file_id:legacyId});
  insist((await fs.readFile(legacyPath)).equals(PNG),'Legacy image removed');
 }
 reject(await call('DELETE',target,undefined,{}),[401,403]);insist(!!await get(id),'Anonymous delete removed row');const r=await call('DELETE',target);if(c.category&&r.status===501&&r.data?.message==='Category image requires verified transactional filesystem deletion.'){const retained=await get(id);insist(retained&&retained[c.asset]===before[c.asset],'Blocked delete changed category');await asset(retained);return {blocked:r.data.message};}ok(r);insist(!await get(id),'Dummy row was not deleted');if(c.asset&&Number(before[c.asset])>0){const rows=await sql('SELECT upload_image_id FROM upload_images WHERE upload_image_id=?',[before[c.asset]]);insist(rows.length===0,'Linked image metadata not removed');if(ownedPath)await fs.access(ownedPath).then(()=>{throw Error('Owned file remains');},e=>{if(e.code!=='ENOENT')throw e;});}});
 await check('DELETE '+p+'/delete-selected','Bulk-delete two independent dummy rows; verify each DB state',async()=>{const a=await seed(name+' bulk a'),b=await seed(name+' bulk b');reject(await call('DELETE',p+'/delete-selected',{ids:[a,b]},{}),[401,403]);insist(!!await get(a)&&!!await get(b),'Anonymous bulk delete changed DB');ok(await call('DELETE',p+'/delete-selected',{ids:[a,b]}));for(const x of [a,b]){const row=await get(x);insist(c.soft?Number(row?.is_delete)===1:!row,'Bulk delete not persisted for ID '+x);}});
 }
}
