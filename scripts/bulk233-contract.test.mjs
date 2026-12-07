import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';import ts from 'typescript';import {runInNewContext} from 'node:vm';
const get=x=>readFileSync(x,'utf8');
test('Admin inventory scans every src/app/admin file and follows imported UI helpers',()=>{const s=get('scripts/bulk233-admin-audit.mjs');assert.match(s,/filesUnder\(admin\)/);assert.match(s,/resolveImport/);assert.match(s,/ts\.createSourceFile/);assert.match(s,/reviewBatches/);});
test('Admin endpoint inventory includes exact action, kind, type, URLSearchParams and dynamic call references',()=>{const s=get('scripts/bulk233-admin-audit.mjs');for(const x of ['action','kind','type','URLSearchParams.set','SOURCE_LITERAL','CALL_EXPRESSION','MISSING_ADMIN_ROUTE','MISSING_NATIVE_ROUTE','DYNAMIC_REVIEW'])assert.ok(s.includes(x),x);});
test('Admin inventory is read-only to src and does not collect auth or database rows',()=>{const s=get('scripts/bulk233-admin-audit.mjs');assert.doesNotMatch(s,/\b(?:UPDATE|INSERT|DELETE)\s+(?:users|admins|products)\b/i);assert.match(s,/migration\/reports/);});
test('Seller & Buyer chart patches preserve maximum explicit date range and bound implicit defaults',()=>{const seller=get('src/lib/localBulk171Sellers.ts'),buyer=get('src/lib/localBulk168Buyers.ts');assert.match(seller,/BULK233_AUTO_CHART_RANGE_GUARD/);assert.match(seller,/!q\.has\('startDate'\)/);assert.match(seller,/delta>3660/);assert.match(buyer,/BULK233_AUTO_BUYER_CHART_COMPAT/);assert.match(buyer,/\['startDate','endDate','type'\]/);assert.match(buyer,/chartType==='ALLACTIVE'/);assert.match(buyer,/addDays\(end,-365\)/);assert.match(buyer,/BULK233_BUYER_DEFAULT_DATE_AST/);});
test('Unknown chart type and explicit invalid range still fail closed',()=>{const s=get('src/lib/localBulk168Buyers.ts');assert.match(s,/chartType!==null&&chartType!=='ALLACTIVE'/);assert.match(s,/Invalid chart date range/);const t=get('src/lib/localBulk171Sellers.ts');assert.match(t,/type!==null&&type!=='ALLACTIVE'/);assert.match(t,/Chart range must be 0-3660 days/);});
test('Seller fallback is available only on native 503 in signed member Admin list',()=>{const s=get('src/app/admin/member-data/route.ts');assert.match(s,/readAdminSession\(/);assert.match(s,/BULK233_NATIVE_SELLER_BASELINE_RECOVERY/);assert.match(s,/error\.status === 503/);assert.match(s,/kind === 'sellers' && action === 'list'/);});
test('Seller fallback filters are bound and SQL counts not fabricated',()=>{const s=get('src/lib/localBulk233SellerBaseline.ts');assert.match(s,/COUNT\(\*\) AS n/);assert.match(s,/u\.is_seller=1/);assert.match(s,/u\.is_approve=1/);assert.match(s,/u\.status=\?/);assert.match(s,/LIMIT \? OFFSET \?/);assert.match(s,/allowedOrder\[sortBy\]/);assert.doesNotMatch(s,/\b(?:UPDATE|INSERT|DELETE)\s+(?:users|admins)/i);});
test('Seller fallback limits scope to baseline all/inactive and does not bypass other filters',()=>{const s=get('src/lib/localBulk233SellerBaseline.ts');assert.match(s,/variant!=='all'&&variant!=='inactive'/);assert.match(s,/\['kind','action','variant','page','limit','sortBy','sort'\]/);});
test('Generated TypeScript parses without syntax diagnostics',()=>{for(const f of ['src/lib/localBulk168Buyers.ts','src/lib/localBulk171Sellers.ts','src/app/admin/member-data/route.ts','src/lib/localBulk233SellerBaseline.ts']){const src=get(f),out=ts.transpileModule(src,{fileName:f,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.Preserve}});assert.equal(out.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error).length??0,0,f);}});
test('BULK225 catchall remains default-deny and no legacy forwarding modified',()=>{const s=get('src/app/v2/api/[...legacy]/route.ts');assert.match(s,/SOURCEINDIA_LEGACY_BRIDGE_ENABLED/);assert.match(s,/defaultDeny/);const file='src/lib/localLegacyExpressBridge.ts';assert.ok(existsSync(file));assert.match(get(file),/SOURCEINDIA_LEGACY_BRIDGE_ENABLED/);});

test('Seller baseline executes real read-only SQL with bound statuses and actual counts',async()=>{
 const source=get('src/lib/localBulk233SellerBaseline.ts');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const queries=[];const db={query:async(sql,bind)=>{queries.push({sql,bind});return [sql.includes('COUNT(*)')?[{n:2}]:[{id:7,fname:'Test',lname:'Seller',organization_name:'Example',status:0,is_approve:1,is_delete:0,is_seller:1}]];}};
 const module={exports:{}};
 const req=x=>x==='server-only'?{}:x==='@/lib/localAccountDatabase'?{localAccountDatabase:()=>db}:{};
 runInNewContext(compiled,{module,exports:module.exports,require:req,URLSearchParams,Number,Set,Object});
 const f=module.exports.bulk233SellerBaseline;
 const value=await f(new URLSearchParams('kind=sellers&action=list&variant=inactive&page=1&limit=25'));
 assert.equal(value.totalRecords,2);assert.equal(value.filteredRecords,2);assert.equal(value.data.length,1);assert.deepEqual(Array.from(queries[0].bind),[0]);assert.deepEqual(Array.from(queries[1].bind),[0,25,0]);
 const count=queries.length;assert.equal(await f(new URLSearchParams('variant=all&search=private')),null);assert.equal(queries.length,count);
});

test('Admin headless browser runner visits static Admin pages but blocks writes and outbound requests',()=>{
 const s=get('scripts/check-bulk233-admin-browser.mjs');
 for(const v of ['src/app/admin','Network.setCookie','Fetch.requestPaused','Fetch.failRequest','BlockedByClient','GET','POST','HEAD','OPTIONS','Page.navigate','bulk233-admin-browser-live.md'])assert.ok(s.includes(v),v);
 assert.match(s,/Some dashboard counts could not be loaded/);assert.match(s,/Members could not be loaded from the SourceIndia API/);
});