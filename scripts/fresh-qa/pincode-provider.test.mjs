import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

// Execute the real GET and adapter with an in-memory provider. No live
// connectivity, credentials or changes to the app's network policy.
function load(file,imports,fetch){
  const source=fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');
  const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  const exports={};
  vm.runInNewContext(outputText,{exports,Response,AbortSignal,fetch,process:{env:{}},require:key=>{
    assert.ok(Object.hasOwn(imports,key));return imports[key];
  }},{filename:file});
  return exports;
}
const payload=[{Status:'Success',PostOffice:[{Name:'QA Office',Pincode:'452001'}]}];
for(const [name,pin,provider,status] of [
  ['reject invalid input before fetch','abc',null,400],
  ['forward an array','452001',()=>Response.json(payload),200],
  ['reject non-array JSON','452001',()=>Response.json({}),502],
  ['reject HTML','452001',()=>new Response('<html>'),502],
  ['reject upstream failure','452001',()=>Response.json([],{status:503}),502],
  ['handle transport error','452001',()=>{throw Error('Offline')},502],
]){
  test('pincode simulated provider - '+name,async()=>{
    const calls=[];
    const adapter=load('src/lib/localBulk115Location.ts',{'@/lib/localAccountDatabase':{},'@/lib/localLocationCatalog':{}},async(url,init)=>{
      calls.push({url,init});return provider();
    });
    const route=load('src/app/v2/api/location/pincode/[pin]/route.ts',{'@/lib/localBulk115Location':adapter});
    const r=await route.GET(new Request('http://localhost/v2/api/location/pincode/'+pin),{params:Promise.resolve({pin})});
    assert.equal(r.status,status);assert.equal(calls.length,provider?1:0);
    if(provider){
      assert.equal(calls[0].url,'https://api.postalpincode.in/pincode/'+pin);
      assert.equal(calls[0].init.redirect,'error');assert.equal(calls[0].init.cache,'no-store');
      assert.ok(calls[0].init.signal instanceof AbortSignal);
    }
    if(status===200)assert.deepEqual(await r.json(),payload);
    else assert.ok((await r.json()).error);
  });
}
