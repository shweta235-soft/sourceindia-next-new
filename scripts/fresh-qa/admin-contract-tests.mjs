import fs from 'node:fs';
import {signIn,insist} from './auth.mjs';
export const adminContracts=JSON.parse(fs.readFileSync(new URL('./admin-contracts.json',import.meta.url),'utf8'));
const q=s=>{insist(/^[a-zA-Z0-9_]+$/.test(s),'Invalid SQL identifier');return '`'+s+'`';};
const equal=(a,b)=>a===null||b===null?a===b:String(a)===String(b);
const getResult=(r,status=200)=>{insist(r.status===status&&r.data!==null,`Expected HTTP ${status}; got ${r.status}: ${String(r.data?.message??'').slice(0,150)}`);return r.data;};
const verify=(row,fields)=>{insist(!!row,'Dummy record missing');for(const [k,v] of Object.entries(fields))insist(equal(row[k],v),`DB field mismatch: ${k}`);};
export function buildFields(c,f,marker,asset,core){const k=c.resource;const common={name:marker,title:marker,status:1};const values={...common,coreactivity:core,color:'#123456',file_id:asset,cat_file_id:asset,stock_file_id:asset,prefix:'QA',top_category:0,is_other:0,price:100,sub_title:marker,free:0,user:5,enquiries:5,category:f.category,product:5,is_default:0,expire_days:365,elcina_plan:1,ticket_category:f.ticketCategory,interest_category_id:f.interestCategory,link:'/faq',category_id:f.category,subcategory_id:f.subcategory,item_category_id:f.itemCategory,item_subcategory_id:f.itemSubcategory,page:'qa-'+marker,section:'qa-section',meta_key:'qa-'+marker,meta_value:marker,description:marker,button_text:'QA',button_url:'/faq',meta_title:marker,meta_keyword:marker,meta_description:marker,is_edit:1,code:marker,list:marker,type:1,user_type:'QA',fname:marker,lname:'Dummy',email:marker.toLowerCase().replace(/[^a-z0-9]/g,'')+'@qa.invalid',subject:marker,message:marker};if(k==='membership-plans')values.category=5;if(k==='mail-master')values.type='QA';if(k==='user-categories')values.type=1;const fieldRules=c.handler==='bulk104Handle'?c.spec.edit:c.config?.fields;const payload={};for(const name of Object.keys(fieldRules??{})){insist(Object.hasOwn(values,name),'No audited field fixture: '+name);payload[name]=values[name];}const columns=c.spec.display??c.spec.columns;const fixture=Object.fromEntries(Object.entries(values).filter(([key])=>columns.includes(key)));if(columns.includes('slug'))fixture.slug=marker.toLowerCase().replace(/[^a-z0-9]+/g,'-');return{payload,fixture};}
export async function testAdminContracts(s,inventory,results,log,signal){
 const keys=new Set(inventory.map(x=>x.key));const selected=adminContracts.filter(c=>keys.has(c.key));if(!selected.length)return;
 let auth;try{auth=await signIn(s,'admin');}catch(e){for(const c of selected)results.set(c.key,{status:'BLOCKED',detail:'Admin authentication prerequisite failed: '+e.message});return;}
 const sql=async (query,args=[]) => (await s.db.execute(query,args))[0];
 // These supporting rows never touch the source database. They are created in this run's isolated schema.
 const asset=await s.seedFixture('upload_images',{file:'qa-fixture.png'});const core=await s.seedFixture('core_activities',{name:s.key+' support core',color:'#123456',file_id:asset});
 let idx=0;
 for(const c of selected){if(signal?.aborted)throw Error('Cancelled');const marker=s.key+' A'+(++idx),t=q(c.spec.table),pk=q(c.spec.key),action=c.action,soft=c.spec.softDelete??c.spec.deleted,base=c.url;
  const cases=[];let blocked=false;const run=async(name,fn)=>{if(signal?.aborted)throw Error('Cancelled');try{await fn();cases.push({description:name,status:'PASS'});}catch(e){cases.push({description:name,status:'FAIL',detail:String(e.message).slice(0,350)});}};
  const get=async id=>(await sql(`SELECT * FROM ${t} WHERE ${pk}=?`,[id]))[0];
  const count=async (active=false)=>Number((await sql(`SELECT COUNT(*) AS n FROM ${t}${active&&soft?' WHERE is_delete=0':''}`))[0].n);
  const snapshot=async id=>JSON.stringify(await get(id));
  let payload,fixture;try{({payload,fixture}=buildFields(c,s.fixtures,marker,asset,core));}catch(e){results.set(c.key,{status:'BLOCKED',detail:'Missing fixture field: '+e.message});continue;}const seed=async (suffix='')=>{const f={...fixture};const field=c.spec.search?.[0];if(suffix&&field&&typeof f[field]==='string')f[field]+=suffix;return s.seedFixture(c.spec.table,f);};
  const call=(url,b,credential=auth)=>s.request(c.method,url,b,credential);
  const deny=async(url,b)=>{const r=await call(url,b,{});insist(r.status===401,'Anonymous call should return 401; got '+r.status);};
  const invalid=async(url,b,expected=400)=>getResult(await call(url,b),expected);
  let id,url;
  try{
   if(action!=='create'){id=await seed();insist(Number.isSafeInteger(id)&&id>0,'Fixture ID missing');}url=base.replace('[id]',String(id));
   log(c.key+' | '+c.handler+' '+action);
   if(c.unsupported){await run('Anonymous access rejected',()=>deny(url,action==='deleteSelected'?{ids:[id]}:undefined));await run('Configured deletion denial leaves dummy unchanged',async()=>{const before=await snapshot(id);getResult(await call(url,action==='deleteSelected'?{ids:[id]}:undefined),409);insist(await snapshot(id)===before,'Disabled deletion changed DB');});blocked=true;}
   else if(action==='create'){
    await run('Anonymous create rejected; DB unchanged',async()=>{const before=await count();await deny(url,payload);insist(await count()===before,'Anonymous create changed count');});
    await run('Invalid create rejected; DB unchanged',async()=>{const before=await count();await invalid(url,{__invalid:true});insist(await count()===before,'Invalid create changed count');});
    await run('Positive create; verify generated ID, all supplied DB fields and row count',async()=>{const before=await count();const r=getResult(await call(url,payload),201);insist(r.success===true&&Number(r.id)>0,'Create result missing ID');const row=await get(r.id);verify(row,payload);if(c.config?.slug&&payload.name)verify(row,{slug:fixture.slug});insist(await count()===before+1,'Create did not insert exactly one row');});
   }else if(['list','serverSide','count','detail'].includes(action)){
    await run('Anonymous read rejected',()=>deny(url));
    const row=await get(id);const fields=(c.spec.display??c.spec.columns).filter(k=>!['created_at','updated_at'].includes(k)&&Object.hasOwn(fixture,k));const expected=Object.fromEntries(fields.map(k=>[k,row[k]]));
    if(action==='count'){
     await run('Count matches independent DB query on seeded records',async()=>{const r=getResult(await call(url));insist(Number(r.total)===await count(true),'API count differs from DB');});
     if(c.handler==='bulk106Handle')await run('Invalid filter rejected',()=>invalid(url+'?filterId=0'));
    }else if(action==='detail'){
     await run('Exact dummy detail matches DB fields',async()=>{const r=getResult(await call(url));insist(Number(r.item?.id)===id,'Detail identity mismatch');verify(r.item,expected);});
     await run('Invalid ID rejected',()=>invalid(base.replace('[id]','0')));
     await run('Missing record returns 404',async()=>{const missing=Number((await sql(`SELECT COALESCE(MAX(${pk}),0)+1 AS n FROM ${t}`))[0].n);await invalid(base.replace('[id]',String(missing)),undefined,404);});
    }else{
     const field=c.spec.search?.[0];const needle=field&&typeof fixture[field]==='string'?fixture[field]:null;
     await run('Filter and pagination return the exact seeded DB record',async()=>{const params=new URLSearchParams({page:'1',limit:'50',sortBy:'id',sort:'DESC'});if(needle)params.set('search',needle);const r=getResult(await call(url+'?'+params));const rows=action==='list'?r.items:r.data;insist(Array.isArray(rows)&&rows.length<=50,'Invalid list payload');const match=rows.find(x=>Number(x.id)===id);verify(match,expected);if(action==='serverSide'){insist(Number(r.totalRecords)===await count(true),'Total records mismatch');if(needle){const fields=c.spec.search.map(q);const n=Number((await sql(`SELECT COUNT(*) AS n FROM ${t} WHERE ${soft?'is_delete=0 AND ':''}(${fields.map(k=>k+' LIKE ?').join(' OR ')})`,fields.map(()=>'%'+needle+'%')))[0].n);insist(Number(r.filteredRecords)===n,'Filtered records mismatch');}}});
     await run('Invalid pagination rejected',()=>invalid(url+'?page=0'));
     if(needle)await run('Nonmatching search returns empty result',async()=>{const r=getResult(await call(url+'?search='+encodeURIComponent(marker+' impossible match')));insist((action==='list'?r.items:r.data)?.length===0,'Search returned unexpected rows');});
    }
   }else if(action==='update'){
    const field=Object.keys(payload).find(k=>['name','title','meta_value','code'].includes(k))??Object.keys(payload).find(k=>typeof payload[k]==='string');insist(field,'Missing editable field');const updated={...payload,[field]:marker+' changed'};const body=c.handler==='bulk107Handle'?{[field]:updated[field]}:updated;
    await run('Anonymous update rejected; row unchanged',async()=>{const before=await snapshot(id);await deny(url,body);insist(await snapshot(id)===before,'Anonymous update changed DB');});
    await run('Invalid update rejected; row unchanged',async()=>{const before=await snapshot(id);await invalid(url,{__invalid:true});insist(await snapshot(id)===before,'Invalid update changed DB');});
    await run('Valid update persisted; verify exact fields and ID',async()=>{const r=getResult(await call(url,body));insist(r.success===true&&Number(r.id)===id,'Update result identity mismatch');verify(await get(id),body);});
   }else if(action==='status'){
    await run('Anonymous status change rejected; row unchanged',async()=>{const before=await snapshot(id);await deny(url,{status:0});insist(await snapshot(id)===before,'Anonymous request modified row');});
    await run('Invalid status rejected; row unchanged',async()=>{const before=await snapshot(id);await invalid(url,{status:2});insist(await snapshot(id)===before,'Invalid status modified row');});
    await run('Deactivate and reactivate via API; verify both persisted DB states',async()=>{for(const status of [0,1]){const r=getResult(await call(url,{status}));insist(r.success===true&&Number(r.id)===id,'Status identity mismatch');verify(await get(id),{status});}});
   }else if(action==='delete'||action==='deleteSelected'){
    const ids=action==='deleteSelected'?[id,await seed(' B')]:[id];const body=action==='deleteSelected'?{ids}:undefined;
    await run('Anonymous deletion rejected; all dummy rows unchanged',async()=>{const before=await Promise.all(ids.map(snapshot));await deny(url,body);insist(JSON.stringify(await Promise.all(ids.map(snapshot)))===JSON.stringify(before),'Anonymous deletion modified DB');});
    await run('Invalid ID or empty bulk selection rejected',async()=>{if(action==='deleteSelected')await invalid(url,{ids:[]});else await invalid(base.replace('[id]','0'));});
    await run('Delete dummy row(s) via API; verify soft-delete and unrelated rows',async()=>{const before=await count(true);const r=getResult(await call(url,body));insist(r.success===true,'Deletion success flag missing');for(const target of ids)verify(await get(target),{is_delete:1});insist(await count(true)===before-ids.length,'Unexpected active-row count after delete');});
   }else{blocked=true;cases.push({description:'Unsupported contract action',status:'BLOCKED'});}
  }catch(e){cases.push({description:'Fixture or setup',status:'FAIL',detail:String(e.message).slice(0,350)});}
  const failed=cases.find(x=>x.status==='FAIL');results.set(c.key,{status:failed?'FAIL':blocked?'BLOCKED':cases.length?'PASS':'BLOCKED',detail:failed?.detail??(blocked?'Source intentionally disables required deletion; denial checked, not CRUD PASS':'Functional API and database assertions executed'),cases});
 }
}
