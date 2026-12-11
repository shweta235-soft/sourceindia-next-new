import fs from 'node:fs';
import assert from 'node:assert/strict';
import {inventory} from './inventory.mjs';
import {executeModules,applyRestrictions} from './execution-audit.mjs';
import {testFinalEndpoints} from './final-endpoint-tests.mjs';
import {testRemainingWorkflows} from './remaining-workflow-tests.mjs';
import {testContentWrites} from './content-write-tests.mjs';
import {testNativeContent} from './native-content-tests.mjs';
import {testSharedContracts} from './shared-contract-tests.mjs';
import {testAdminContracts} from './admin-contract-tests.mjs';
import {testCatalog} from './catalog-tests.mjs';
import {signIn} from './auth.mjs';

export async function check(s,record,report,signal){
  const root=process.cwd(),index=JSON.parse(fs.readFileSync(new URL('./source-contract-index.json',import.meta.url)));
  const target=new Set(Object.keys(index).filter(k=>index[k]==='source-disabled-operation'));
  for(const key of ['PUT /v2/api/categories/[id]','DELETE /v2/api/categories/[id]','POST /v2/api/items','POST /v2/api/item_sub_category'])target.add(key);
  const all=inventory(root).apis,items=all.filter(x=>target.has(x.key)||x.key==='POST /v2/api/categories');
  report.discovered=all.length;
  assert.equal(target.size,34);assert.equal(items.length,35);
  const results=new Map(),requests=[];
  const modules=[['Final',testFinalEndpoints],['Remaining',testRemainingWorkflows],['Content',testContentWrites],['Native',testNativeContent],['Shared',testSharedContracts],['Admin',testAdminContracts],['Catalog',testCatalog]];
  report.requests=requests;
  report.audit=await executeModules(modules,{...s,request:async(method,url,...rest)=>{
    const r=await s.request(method,url,...rest);
    requests.push({method,path:url.split('?')[0],status:r.status});
    return r;
  }},items,results,console.log,signal,root);
  applyRestrictions(results,index);
  for(const item of items)if(target.has(item.key))record({...item,...(results.get(item.key)??{status:'FAIL',detail:'No test result'})});
  assert.equal(report.audit.errors.length,0);
  assert.equal(results.get('POST /v2/api/categories')?.status,'PASS','Category upload prerequisite');
  const auth=await signIn(s,'admin');
  const id=await s.seedFixture('categories',{name:'QA image free',slug:'qa-image-free',prefix:'QA',cat_file_id:0,status:1,top_category:0});
  const url='/v2/api/categories/'+id;
  const read=async()=>(await s.db.execute('SELECT status,name FROM categories WHERE category_id=?',[id]))[0];
  report.partial=[];
  const update=await s.request('PUT',url,{status:0},auth);
  assert.equal(update.status,200);assert.deepEqual(await read(),[{status:0,name:'QA image free'}]);
  report.partial.push('PUT category without rename persisted status and retained name.');
  const del=await s.request('DELETE',url,undefined,auth);
  assert.equal(del.status,200);assert.equal((await read()).length,0);
  report.partial.push('DELETE removed an unlinked category without an image.');
}
