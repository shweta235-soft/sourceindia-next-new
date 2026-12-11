import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import vm from 'node:vm';
import ts from 'typescript';

// The Express archive is deliberately never loaded. Run the real route and
// bridge against an echo server to test HTTP forwarding only.
function compile(file){
  return ts.transpileModule(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText;
}
const bridge=compile('src/lib/localLegacyExpressBridge.ts');
const route=compile('src/app/v2/api/[...legacy]/route.ts');
for(const method of ['GET','HEAD','OPTIONS','POST','PUT','PATCH','DELETE']){
  test('legacy transport only - '+method,async()=>{
    let server;
    const seen=[],env={NODE_ENV:'development'};
    const echo=async(req,res)=>{
      let body='';for await(const chunk of req)body+=chunk;
      seen.push({method:req.method,path:req.url,body,custom:req.headers['x-qa-echo'],proxy:req.headers['proxy-authorization']});
      res.setHeader('x-qa-reply','received');res.setHeader('connection','close');
      res.statusCode=method==='OPTIONS'?204:200;res.end('echo');
    };
    const modules={
      'node:path':path,
      'node:http':{createServer:handler=>(server=http.createServer(handler))},
      'node:module':{createRequire:expected=>file=>{assert.equal(file,expected);return echo}}
    };
    function load(code){
      const exports={};
      vm.runInNewContext(code,{exports,URL,Headers,Response,process:{env,cwd:()=>process.cwd()},
        require:k=>{assert.ok(Object.hasOwn(modules,k));return modules[k]},
        fetch:(url,init)=>{
          assert.equal(new URL(url).origin,'http://127.0.0.1:'+server.address().port);
          assert.equal(init.redirect,'manual');return fetch(url,init);
        }});
      return exports;
    }
    modules['@/lib/localLegacyExpressBridge']=load(bridge);
    const handler=load(route)[method],write=['POST','PUT','PATCH','DELETE'].includes(method);
    const request=()=>new Request('http://localhost/v2/api/qa-echo?a=1',{method,
      headers:{'x-qa-echo':'dummy','proxy-authorization':'dummy'},body:write?'dummy':undefined});
    try{
      assert.equal((await handler(request())).status,404);
      env.SOURCEINDIA_LEGACY_BRIDGE_ENABLED='1';
      if(write)assert.equal((await handler(request())).status,403);
      assert.equal(server,undefined);
      if(write)env.SOURCEINDIA_LEGACY_COMPAT_WRITES='1';
      const response=await handler(request());
      assert.equal(response.status,method==='OPTIONS'?204:200);
      assert.equal(await response.text(),['HEAD','OPTIONS'].includes(method)?'':'echo');
      assert.equal(response.headers.get('x-qa-reply'),'received');
      assert.equal(response.headers.get('cache-control'),'no-store');
      assert.equal(response.headers.has('connection'),false);
      assert.deepEqual(seen,[{method,path:'/v2/api/qa-echo?a=1',body:write?'dummy':'',custom:'dummy',proxy:undefined}]);
    }finally{if(server?.listening)await new Promise(resolve=>server.close(resolve))}
  });
}
