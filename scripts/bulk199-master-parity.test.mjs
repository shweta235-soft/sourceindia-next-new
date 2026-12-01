/** BULK199 focused master runner contract; no DB, writes, credentials or HTTP requests. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {normalizePath,riskFor,isLocalHttpOrigin,SAFE_SAMPLES,curatedSamples,mismatchFields} from './bulk199-master-parity.mjs';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const code=readFileSync(join(root,'scripts/bulk199-master-parity.mjs'),'utf8');
const csv=readFileSync(join(root,'migration/phase57-express-endpoints.csv'),'utf8');
const legacy=csv.trim().split(/\r?\n/).slice(1).map(s=>{const [method,path]=s.split(',');return {method,path};});

test('master ledger has exactly 516 unique original HTTP method/path registrations',()=>{
 assert.equal(legacy.length,516);
 assert.equal(new Set(legacy.map(r=>r.method+' '+normalizePath(r.path))).size,516);
 assert.equal(legacy.filter(r=>r.method==='GET').length,270);
 assert.equal(legacy.filter(r=>r.method==='POST').length,93);
 assert.equal(legacy.filter(r=>r.method==='DELETE').length,62);
});
test('no HTTP request is made in default static-only mode',()=>{
 assert.match(code,/if\(args\.includes\('--http-safe'\)\)/);
 assert.match(code,/http=null/);
 assert.match(code,/execFileSync\(process\.execPath,\[auditor\]/);
 assert.match(code,/behavioral_parity:'NOT_VERIFIED'/);
 assert.match(code,/behavior_fully_verified_by_this_run:0/);
});
test('mutating GET, tracking GET, and writes are always blocked from curated HTTP samples',()=>{
 for(const p of ['/v2/api/open_enquiries/openenquiry-entry','/v2/api/users/insert-from-company','/v2/api/products/product-keyword-update','/v2/api/sellers/sendmail-cron']){
  assert.match(riskFor('GET',p),/UNSAFE_GET/);
  assert.ok(!SAFE_SAMPLES.some(s=>normalizePath(s)===normalizePath(p)));
 }
 assert.equal(riskFor('POST','/v2/api/products/'),'DB_OR_WORKFLOW_WRITE');
 assert.match(riskFor('DELETE','/v2/api/products/:id'),/DELETE/);
});
test('optional HTTP compares ONLY original GET signatures and uses approved static fixtures',()=>{
 const selected=curatedSamples(legacy);
 assert.equal(selected.length,17);
 assert.ok(selected.every(x=>legacy.some(r=>r.method==='GET'&&normalizePath(r.path)===normalizePath(x).replace(/\/999999999999999(?=\/|$)/g,'/:param'))));
 assert.ok(selected.every(x=>x.startsWith('/v2/api/')));
});
test('URL validator refuses remote, HTTPS, embedded credentials, query strings and nested paths',()=>{
 for(const u of ['https://localhost:3000','http://example.com:3000','http://127.0.0.1:3000/api','http://foo:bar@127.0.0.1:3000','http://localhost:3000/?token=x','file:///tmp/test'])
  assert.equal(isLocalHttpOrigin(u),false,u);
 assert.equal(isLocalHttpOrigin('http://127.0.0.1:3000'),true);
 assert.equal(isLocalHttpOrigin('http://localhost:5000'),true);
});
test('mismatch report contains only bounded field paths, never raw PII/secret values',()=>{
 const a={email:'alice@example.com',token:'a-secret',data:[{id:1,status:1}]};
 const b={email:'bob@example.com',token:'another-secret',data:[{id:2,status:1}]};
 const diffs=mismatchFields(a,b);
 assert.ok(diffs.length);
 assert.ok(diffs.every(x=>!x.includes('@')&&!x.includes('secret')&&!x.includes('alice')&&!x.includes('bob')));
 assert.ok(diffs.length<=8);
});
test('audit includes both API trees and refuses legacy catch-all as native coverage',()=>{
 const scan=readFileSync(join(root,'scripts/bulk196-inventory.mjs'),'utf8');
 assert.match(scan,/src\/app\/v2\/api/);
 assert.match(scan,/src\/app\/api/);
 assert.match(scan,/src\/app\/admin\/api/);
 assert.match(scan,/\[\.\.\.legacy\]/);
 assert.match(scan,/bridge/);
 assert.match(code,/inventory_sha256/);
});
test('safe CLI help works with no database or network access',()=>{
 const result=execFileSync(process.execPath,[join(root,'scripts/bulk199-master-parity.mjs'),'--help'],{cwd:root,encoding:'utf8',timeout:12000});
 assert.match(result,/static-only/);
 assert.match(result,/--http-safe/);
});
