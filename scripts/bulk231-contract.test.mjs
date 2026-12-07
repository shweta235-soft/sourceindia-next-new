import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {classifyIssue,CATEGORIES,routeInventory,scanNewDependencies} from './bulk231-classify.mjs';
const read=p=>readFileSync(p,'utf8');
const old='migration/reports/bulk225-full-src-closeout.json';
test('BULK225 archived inventory exists and includes every candidate with file/line evidence',()=>{
 assert.ok(existsSync(old),'BULK225 report required');
 const json=JSON.parse(read(old));
 assert.ok(Array.isArray(json.issues));
 assert.equal(json.issues.length,json.summary.legacyOrConfigCandidates);
 assert.ok(json.issues.length>0);
 assert.ok(json.issues.every(i=>i.file.startsWith('src/')&&Number.isInteger(i.line)&&i.line>0));
});
test('test fixture URLs are not mistaken for active Express network calls',()=>{
 const i={file:'src/lib/accountSession.test.mjs',line:1,snippet:'http://localhost:4000/v2/api/'};
 assert.equal(classifyIssue(i,"assert.equal('http://localhost:4000/v2/api/')").category,CATEGORIES.TEST);
});
test('media URL config is explicitly retained for review',()=>{
 assert.equal(classifyIssue({file:'src/lib/asset.ts',line:1,snippet:'NEXT_PUBLIC_API_BASE_URL'},'NEXT_PUBLIC_API_BASE_URL').category,CATEGORIES.MEDIA);
});
test('rollback flags remain action-level review, not a false proof of external fetch',()=>{
 const i={file:'src/app/admin/enquiry-data/route.ts',line:1,snippet:'SOURCEINDIA_BULK213_LEGACY_READS'};
 assert.equal(classifyIssue(i,'if(process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1"){}').category,CATEGORIES.ROLLBACK);
 assert.equal(classifyIssue(i,'const nativeOnly = true;').category,CATEGORIES.RESOLVED);
});
test('bridge is only classified gated if master switch plus independent guard exists',()=>{
 const i={file:'src/lib/localBulk121TicketWriteBridge.ts',line:1,snippet:'legacyExpressBridgeRequest'};
 assert.equal(classifyIssue(i,'SOURCEINDIA_LEGACY_BRIDGE_ENABLED SOURCEINDIA_TICKET_LEGACY_WRITES_ENABLED SOURCEINDIA_LEGACY_COMPAT_WRITES').category,CATEGORIES.BRIDGE);
 assert.equal(classifyIssue(i,'legacyExpressBridgeRequest').category,CATEGORIES.BRIDGE_FAIL);
});
test('exact public baseline native routes and catch-all exist with GET methods',()=>{
 const routes=routeInventory();
 assert.equal(routes.length,3);
 for(const r of routes)assert.ok(r.exists&&r.hasGET,`Missing native GET: ${r.file}`);
});
test('legacy catch-all defaults deny before delegating, even in development',()=>{
 const catchAll=read('src/app/v2/api/[...legacy]/route.ts');
 const start=catchAll.indexOf('const defaultDeny');
 assert.ok(start>=0&&catchAll.indexOf('SOURCEINDIA_LEGACY_BRIDGE_ENABLED',start)>start);
 assert.match(catchAll,/status:\s*404/);
 for(const method of ['GET','HEAD','OPTIONS','POST','PUT','PATCH','DELETE'])assert.match(catchAll,new RegExp(`export\\s+const\\s+${method}\\s*=\\s*defaultDeny`));
});
test('server-side shared fetch requires Next native origin instead of legacy fallback',()=>{
 const api=read('src/lib/api.ts');
 assert.match(api,/SOURCEINDIA_NEXT_ORIGIN/);
 assert.doesNotMatch(api,/legacyServerBase/);
});
test('new potentially active remote URL or direct bridge uses get independently reported',()=>{
 const candidates=scanNewDependencies();
 assert.ok(Array.isArray(candidates));
 assert.ok(candidates.every(x=>x.file&&x.line>=0&&x.category));
});
test('HTTP checker is public GET-only with native JSON and catch-all denial expectations',()=>{
 const src=read('scripts/check-bulk231-http.mjs');
 assert.ok(src.includes("method:'GET'"));
 assert.ok(src.includes('x-sourceindia-legacy-bridge'));
 assert.ok(src.includes('companies')&&src.includes('categories'));
 assert.doesNotMatch(src,/method\s*:\s*['"](?:POST|PUT|PATCH|DELETE)['"]/);
});
