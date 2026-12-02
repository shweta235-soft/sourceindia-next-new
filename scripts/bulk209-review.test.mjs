import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BULK,EXPECTED,loadBatch,routeFile,methodExported,PROBES,approvedProbes,assertSafeProbe,loopbackOrigin} from './bulk209-contract.mjs';
const fixture={total_original:516,batches:[{id:BULK,routes:EXPECTED.map(([method,path,module])=>({method,path,module,flags:[]}))}]};
test('BULK209 has exactly 12 audited operations, 11 GET, 1 deferred POST',()=>{
 const r=loadBatch(fixture);
 assert.equal(r.length,12);assert.equal(r.filter(v=>v.method==='GET').length,11);
 assert.equal(r.filter(v=>v.method!=='GET').length,1);
 assert.equal(new Set(r.map(v=>v.method+' '+v.path)).size,12);
});
test('fail closed on wrong audit count, missing batch or method/path changes',()=>{
 assert.throws(()=>loadBatch({...fixture,total_original:515}));
 assert.throws(()=>loadBatch({...fixture,batches:[]}));
 const t=structuredClone(fixture);t.batches[0].routes[5].path='/v2/api/sellers/sendmail-cron';assert.throws(()=>loadBatch(t));
 const u=structuredClone(fixture);u.batches[0].routes[4].method='GET';assert.throws(()=>loadBatch(u));
});
test('Next.js dynamic file mapping and method detection',()=>{
 assert.equal(routeFile('/v2/api/sellers/seller-message/:user_id'),'src/app/v2/api/sellers/seller-message/[user_id]/route.ts');
 assert.equal(routeFile('/v2/api/location/states/:country_id'),'src/app/v2/api/location/states/[country_id]/route.ts');
 assert.equal(methodExported('export async function GET() {}','GET'),true);
 assert.equal(methodExported('export const POST=async ()=>{}','POST'),true);
 assert.equal(methodExported('export async function GET() {}','POST'),false);
});
test('exact 8 anonymous safe probes and no writes or external PIN lookup',()=>{
 assert.equal(PROBES.length,8);assert.equal(approvedProbes(loadBatch(fixture)).length,8);
 for(const p of PROBES){assertSafeProbe(p);assert.ok(p.url.startsWith('/v2/api/'));assert.ok(p.status.every(s=>s===200||s===401));}
 assert.throws(()=>assertSafeProbe({signature:'POST /v2/api/sellers/send-mail',url:'/v2/api/sellers/send-mail'}));
 assert.throws(()=>assertSafeProbe({signature:'GET /v2/api/location/pincode/:pin',url:'/v2/api/location/pincode/462001'}));
});
test('loopback endpoints only; URL credentials/public targets denied',()=>{
 assert.equal(loopbackOrigin('http://127.0.0.1:3000/'),'http://127.0.0.1:3000');
 assert.throws(()=>loopbackOrigin('https://example.com/'));
 assert.throws(()=>loopbackOrigin('http://user:pass@localhost:5000/'));
 assert.throws(()=>loopbackOrigin('http://localhost:3000/a'));
});
