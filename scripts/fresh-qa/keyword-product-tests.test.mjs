import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {keywordProductKeys,graphValue,testKeywordProducts} from './keyword-product-tests.mjs';
test('keyword/product contracts have 25 distinct entries registered in the coverage index',()=>{const idx=JSON.parse(fs.readFileSync(new URL('./source-contract-index.json',import.meta.url)));assert.equal(keywordProductKeys.length,25);assert.equal(new Set(keywordProductKeys).size,25);for(const k of keywordProductKeys)assert.equal(idx[k],'source-mapped-keyword-product');});
test('chart assertion binds the correct category and series; malformed responses fail',()=>{const r={labels:['A','B'],datasets:[{label:'Approved',data:[1,4]},{label:'Unapproved',data:[2,0]}]};assert.equal(graphValue(r,'B','Approved'),4);assert.equal(graphValue(r,'A','Unapproved'),2);assert.throws(()=>graphValue(r,'missing','Approved'));assert.throws(()=>graphValue(r,'B','missing'));assert.throws(()=>graphValue({labels:['A'],datasets:[{label:'Approved',data:[]}]},'A','Approved'));});
test('keyword count contract rejects a wrong HTTP 200 count and accepts the DB count',async()=>{const key='GET /v2/api/keywords/count',results=new Map();let actual=1;const s={key:'QA',fixtures:{},seedFixture:async()=>42,db:{execute:async()=>[[{n:2}]]},request:async()=>({status:200,data:{total:actual}})};await testKeywordProducts(s,[{key}],results,()=>{});assert.equal(results.get(key).status,'FAIL');actual=2;await testKeywordProducts(s,[{key}],results,()=>{});assert.equal(results.get(key).status,'PASS');});
test('sandbox scopes keyword DB identity to its generated database',()=>{const code=fs.readFileSync(new URL('./sandbox.mjs',import.meta.url),'utf8');assert.match(code,/SOURCEINDIA_KEYWORDS_QA_DB_NAME:name/);assert.match(code,/name=sandboxName\(kind,suffix,restrictedChecks\)/);assert.match(code,/waitForProof\(\{origin,expected:\{nonce,db:name,user\}/);});

test('both sandbox naming conventions enforce the disposable identity',async()=>{
 const {sandboxName}=await import('./sandbox.mjs');
 const suffix='012345abcdef';
 assert.equal(sandboxName('api',suffix),'si_fresh_qa_api_'+suffix);
 assert.equal(sandboxName('route',suffix),'si_fresh_qa_route_'+suffix);
 assert.equal(sandboxName('api',suffix,true),'sourceindia_qa_'+suffix);
 assert.throws(()=>sandboxName('route',suffix,true));
 assert.throws(()=>sandboxName('api','sourceindia_next',true));
 assert.throws(()=>sandboxName('other',suffix));
});
