import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
const SUT=join(process.cwd(),'scripts','full-health-check.mjs');
async function route(repo,path){const d=join(repo,'src','app',...path.split('/').filter(Boolean));await mkdir(d,{recursive:true});await writeFile(join(d,'route.ts'),'export async function GET(req:Request){return Response.json({ok:true});}\n');}
test('admin contract parameter, scoped cookie, safe skips and ONLY unexpected failures',async()=>{
  const root=await mkdtemp(join(tmpdir(),'si256-'));
  const observed=[];
  const server=createServer((req,res)=>{
    observed.push({url:req.url,cookie:req.headers.cookie,auth:req.headers.authorization});
    const u=new URL(req.url,'http://localhost');
    const good=u.pathname==='/admin/dashboard-native-data' && u.searchParams.get('resource')==='categories/count' && req.headers.cookie==='si_admin_session=testCookie';
    const search=u.pathname==='/api/local/catalog/taxonomy/search' && u.searchParams.has('q');
    res.setHeader('content-type','application/json');
    res.statusCode=good||search?200:u.pathname==='/public-status'?503:401;
    res.end('{}');
  });
  try{
    for(const p of ['/admin/dashboard-native-data','/api/local/catalog/taxonomy/search','/api/account/session','/v2/api/categories/items','/public-status'])await route(root,p);
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const port=server.address().port;
    let output='';let exit=0;
    try { const out=await exec(process.execPath,[SUT,`--repo=${root}`,`--base=http://127.0.0.1:${port}`],{env:{...process.env,SI_ADMIN_SESSION:'testCookie',SI_USER_BEARER:''}});output=out.stdout; }
    catch(err){output=err.stdout;exit=err.code;}
    assert.equal(exit,1);
    assert.match(output,/503\s+\/public-status/);
    assert.doesNotMatch(output,/401|400|404|SUMMARY|testCookie/);
    assert.equal(observed.length,3);
    assert.equal(observed.filter(x=>x.cookie).length,1);
    assert.equal(observed.find(x=>x.cookie)?.url,'/admin/dashboard-native-data?resource=categories/count');
    assert.equal(observed.find(x=>x.url?.startsWith('/api/local/catalog/'))?.cookie,undefined);
    const p=await exec(process.execPath,[SUT,`--repo=${root}`,`--base=http://127.0.0.1:${port}`,'--plan=true'],{env:{...process.env,SI_ADMIN_SESSION:'testCookie'}});
    assert.match(p.stdout,/skipped_params=1/);
    assert.match(p.stdout,/skipped_auth=1/);
  }finally{server.close();await rm(root,{recursive:true,force:true});}
});
