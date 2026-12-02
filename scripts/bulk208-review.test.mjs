import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EXPECTED,loadBatch,routeFile,methodExported,PROBES,safeProbes,assertSafeProbe,loopbackOrigin} from './bulk208-contract.mjs';
const fixture={total_original:516,batches:[{id:'BULK208',routes:EXPECTED.map(([method,path,module])=>({method,path,module,flags:[]}))}]};
test('BULK208 is exactly 12 audited method/path contracts with six reads and six writes',()=>{
 const batch=loadBatch(fixture);assert.equal(batch.length,12);assert.equal(batch.filter(x=>x.method==='GET').length,6);
 assert.equal(batch.filter(x=>x.method!=='GET').length,6);
 assert.equal(new Set(batch.map(x=>x.method+' '+x.path)).size,12);
});
test('BULK208 prevents substituted, missing, or wrong audit rows',()=>{
 assert.throws(()=>loadBatch({...fixture,total_original:515}));
 assert.throws(()=>loadBatch({...fixture,batches:[{id:'BULK208',routes:fixture.batches[0].routes.slice(1)}]}));
 assert.throws(()=>loadBatch({...fixture,batches:[{id:'BULK208',routes:[{...fixture.batches[0].routes[0],method:'POST'},...fixture.batches[0].routes.slice(1)]}]}));
});
test('dynamic Next.js file mapping and exact method export verification',()=>{
 assert.equal(routeFile('/v2/api/sellers/:id/delete_status'),'src/app/v2/api/sellers/[id]/delete_status/route.ts');
 assert.equal(routeFile('/v2/api/keywords/server-side'),'src/app/v2/api/keywords/server-side/route.ts');
 assert.equal(methodExported('export async function GET(request){}','GET'),true);
 assert.equal(methodExported('export async function GET(request){}','POST'),false);
 assert.equal(methodExported('export {POST} from "./lib"','POST'),true);
});
test('only six whitelisted GET probes and no write/mutating GET requests',()=>{
 assert.equal(PROBES.length,6);assert.equal(safeProbes(loadBatch(fixture)).length,6);
 for(const p of PROBES){assertSafeProbe(p);assert.ok(p.url.startsWith('/v2/api/'));}
 assert.throws(()=>assertSafeProbe({signature:'GET /v2/api/sellers/send-mail',url:'/v2/api/sellers/send-mail'}));
 assert.ok(PROBES.every(p=>!/(?:\/all|\/send-mail|\/cron)(?:[/?]|$)/.test(p.url)));
});
test('loopback origin must not accept public targets or credentials',()=>{
 assert.equal(loopbackOrigin('http://127.0.0.1:3000/'),'http://127.0.0.1:3000');
 assert.throws(()=>loopbackOrigin('https://example.com/'));
 assert.throws(()=>loopbackOrigin('http://user:pass@localhost:3000/'));
 assert.throws(()=>loopbackOrigin('http://127.0.0.1:3000/v2/api/sellers/'));
});
