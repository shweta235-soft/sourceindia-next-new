import test from 'node:test';
import assert from 'node:assert/strict';
import {loadBatch,routeFile,exportedMethod,selection,PROBE_CATALOG,assertSafeProbe,localOrigin} from './bulk207-contract.mjs';
const rows=Array.from({length:12},(_,i)=>({method:i%3?'GET':'DELETE',path:`/v2/api/keywords/test-${i}`,module:'keywords',flags:[]}));
const sample={total_original:516,batches:[{id:'BULK207',routes:rows}]};
test('BULK207 selects exactly its twelve local-audit operations',()=>{
 assert.equal(loadBatch(sample).length,12);
 assert.throws(()=>loadBatch({...sample,total_original:515}),/516/);
 assert.throws(()=>loadBatch({total_original:516,batches:[]}),/BULK207/);
 assert.throws(()=>loadBatch({total_original:516,batches:[{id:'BULK207',routes:rows.slice(0,11)}]}),/12/);
});
test('BULK207 rejects duplicated or excluded operations before writing reports',()=>{
 assert.throws(()=>loadBatch({...sample,batches:[{id:'BULK207',routes:[...rows.slice(0,11),rows[0]]}]}),/Duplicate/);
 assert.throws(()=>loadBatch({...sample,batches:[{id:'BULK207',routes:[{...rows[0],module:'tickets'},...rows.slice(1)]}]}),/excluded/);
});
test('Converts precise Express parameter tokens to Next.js route paths',()=>{
 assert.equal(routeFile('/v2/api/keywords/:id/status'),'src/app/v2/api/keywords/[id]/status/route.ts');
 assert.equal(routeFile('/v2/api/keywords/'),'src/app/v2/api/keywords/route.ts');
 assert.equal(exportedMethod('export async function DELETE(){}','DELETE'),true);
 assert.equal(exportedMethod('export const GET = async()=>{}','GET'),true);
 assert.equal(exportedMethod('export async function POST(){}','GET'),false);
});
test('Never probes write routes or potentially mutating legacy GET /keywords/all',()=>{
 const routes=[...PROBE_CATALOG.map(x=>{const [method,path]=x.signature.split(' ');return {method,path};}),{method:'GET',path:'/v2/api/keywords/all'},{method:'DELETE',path:'/v2/api/keywords/delete-selected'}];
 const probes=selection(routes);
 assert.equal(probes.length,PROBE_CATALOG.length);
 for(const p of probes){assertSafeProbe(p);assert.equal(p.path.includes('/keywords/all'),false);}
 assert.throws(()=>assertSafeProbe({signature:'GET /v2/api/keywords/all',path:'/v2/api/keywords/all'}),/Unapproved/);
});
test('Express/Next parity tools reject external HTTP origins',()=>{
 assert.equal(localOrigin('http://127.0.0.1:5000/'),'http://127.0.0.1:5000');
 assert.throws(()=>localOrigin('https://example.com/'),/loopback/);
 assert.throws(()=>localOrigin('http://127.0.0.1:5000/v2/api'),/loopback/);
 assert.throws(()=>localOrigin('http://alice:pass@127.0.0.1:5000/'),/loopback/);
});
