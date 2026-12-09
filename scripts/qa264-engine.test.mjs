import test from 'node:test';import assert from 'node:assert/strict';import {plan,probe,discover} from './qa264-engine.mjs';
const item={url:'/v2/api/example',method:'GET',kind:'api'};const origin='http://127.0.0.1:3000';
test('all writes blocked',()=>{for(const method of ['POST','PUT','PATCH','DELETE'])assert.ok(plan({...item,method},{[method+' '+item.url]:{expected:[200]}},'apis').skip)});
test('unknown GET and dynamic paths skipped',()=>{assert.ok(plan(item,{},'apis').skip);assert.ok(plan({...item,url:'/v2/api/[id]/count'},{},'apis').skip)});
test('external URL blocked',()=>assert.ok(plan(item,{['GET '+item.url]:{url:'//example.com',expected:[200]}},'apis').skip));
test('unconfigured count is observed, not pass',async()=>{const i={...item,url:'/v2/api/example/count'};const p=plan(i,{},'apis');assert.equal((await probe(i,p,origin,async()=>new Response('{"total":1}',{headers:{'content-type':'application/json'}}))).status,'OBSERVED')});
test('redirect followed for page',async()=>{const i={...item,url:'/privacy_policy',kind:'page'};let n=0;const r=await probe(i,plan(i,{},'routes'),origin,async()=>++n===1?new Response(null,{status:308,headers:{location:'/privacy-policy'}}):new Response('<html></html>',{headers:{'content-type':'text/html'}}));assert.equal(r.status,'OBSERVED');assert.equal(r.finalPath,'/privacy-policy')});
test('login redirect is skip',async()=>{const i={...item,url:'/admin',kind:'page'};assert.equal((await probe(i,plan(i,{},'routes'),origin,async()=>new Response(null,{status:307,headers:{location:'/admin/login'}}))).status,'SKIP')});
test('configured 400 fails',async()=>{const p=plan(item,{['GET '+item.url]:{expected:[200]}},'apis');assert.equal((await probe(item,p,origin,async()=>new Response('{}',{status:400}))).status,'FAIL')});
test('inventory exists',()=>assert.ok(discover().length>0));

import {requestAllowed,roleFor} from './qa266-browser.mjs';
test('browser blocks writes and external requests',()=>{assert.equal(requestAllowed(origin+'/x','POST',origin),false);assert.equal(requestAllowed('https://example.com/x','GET',origin),false);assert.equal(requestAllowed(origin+'/logout','GET',origin),false);assert.equal(requestAllowed(origin+'/categories','GET',origin),true)});
test('account role not guessed',()=>assert.equal(roleFor({url:'/edit_product',file:'src/app/(account)/edit_product/page.tsx'}),'unconfigured'));