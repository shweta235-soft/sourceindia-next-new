import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {remediationRows,makeBatches,frontendDependencies} from './bulk200-remediation-plan.mjs';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const source=(name)=>readFileSync(join(root,name),'utf8');
const target=[
 ['GET','/v2/api/keywords/all','src/app/v2/api/keywords/all/route.ts','bulk200KeywordsAll'],
 ['GET','/v2/api/keywords/:id','src/app/v2/api/keywords/[id]/route.ts','bulk200KeywordDetail'],
 ['POST','/v2/api/categories/','src/app/v2/api/categories/route.ts','bulk200CategoryCreate'],
 ['GET','/v2/api/sellers/sendmail-cron','src/app/v2/api/sellers/sendmail-cron/route.ts','bulk200SellerMailCron'],
];
test('all four native BULK200 route exports use the targeted local helpers',()=>{
 for(const [, ,file,helper] of target){assert.ok(source(file).includes(helper),file);assert.doesNotMatch(source(file),/legacyExpressBridgeRequest|fetch\(/);}
});
test('existing category GET preserved; keyword PUT and DELETE preserved',()=>{
 assert.match(source('src/app/v2/api/categories/route.ts'),/categoryList\(req\)/);
 assert.match(source('src/app/v2/api/keywords/[id]/route.ts'),/export async function PUT/);
 assert.match(source('src/app/v2/api/keywords/[id]/route.ts'),/export async function DELETE/);
});
test('both legacy mutating GETs default to read only and require an explicit QA sync mode',()=>{
 const text=source('src/lib/localBulk200Keywords.ts');assert.match(text,/bulk200_sync/);
 assert.match(text,/if\(doWrite\)/);assert.match(text,/beginTransaction\(\)/);
 assert.match(text,/bulk200QaGate/);assert.match(text,/bulk200VerifyDb/);
});
test('category uploads require QA auth, file signature validation, SQL transaction and orphan cleanup',()=>{
 const text=source('src/lib/localBulk200CategoryCreate.ts');
 for(const pattern of [/bulk200QaGate/,/validSignature/,/beginTransaction/,/category_conflict_logs/,/fileCreated/,/unlink\(filePath\)/])assert.match(text,pattern);
});
test('seller cron cannot run by a normal GET, cannot deliver to original recipients or external SMTP',()=>{
 const text=source('src/lib/localBulk200SellerMailCron.ts');
 for(const pattern of [/bulk200_send=1/,/bulk200QaGate/,/host:'127\.0\.0\.1'/,/to:sink/,/GET_LOCK/,/BULK200_SMTP_QA_SINK/])assert.match(text,pattern);
 assert.doesNotMatch(text,/to:\s*job\.email|host:\s*process\.env/);
});
test('QA gate forbids production and original DB, checks explicit acknowledgement and same origin',()=>{
 const text=source('src/lib/localBulk200Safety.ts');
 for(const pattern of [/NODE_ENV==='production'/,/qa\|test\|sandbox/,/BULK200_QA_DB_ACK/,/x-sourceindia-qa-token/,/Same-origin request required/])assert.match(text,pattern);
});
test('worklist rejects incomplete or malformed 516-route reports',()=>{
 assert.throws(()=>remediationRows({counts:{original:516},rows:[]}));
});
test('worklist enumerates all registrations and enforces max 12 per remediation batch',()=>{
 const rows=Array.from({length:516},(_,i)=>({row:i+1,method:'GET',path:`/v2/api/testmodule/${i}`,native_coverage:'NATIVE_METHOD_PRESENT',handler_files:[],risk:'READ_CANDIDATE_UNVERIFIED',static_evidence:{signals:['POSSIBLE_501_OR_PLACEHOLDER']}}));
 const out=remediationRows({counts:{original:516},rows});
 assert.equal(out.length,516);assert.equal(out[0].behavioral_parity,'NOT_VERIFIED');
 const b=makeBatches(out);assert.equal(b.reduce((n,x)=>n+x.routes.length,0),516);
 assert.ok(b.every(x=>x.routes.length<=12));
});
test('worklist respects excluded previously completed module',()=>{
 const rows=Array.from({length:516},(_,i)=>({row:i+1,method:'GET',path:i===0?'/v2/api/faqcategories/count':`/v2/api/nonexcluded/${i}`,native_coverage:'NATIVE_METHOD_PRESENT',handler_files:[],risk:'READ_CANDIDATE_UNVERIFIED',static_evidence:{signals:i===0?['POSSIBLE_501_OR_PLACEHOLDER']:[]}}));
 assert.equal(remediationRows({counts:{original:516},rows})[0].exclusion_review_only,true);
});
test('frontend scan returns file-level signals without reading/secreting response payloads',()=>{
 const result=frontendDependencies(root);assert.ok(Array.isArray(result));assert.ok(result.every(x=>typeof x.file==='string'&&Array.isArray(x.signals)));
});
test('read-only parity tool excludes the unsafe Express GET and mail cron',()=>{
 const text=source('scripts/compare-bulk200-readonly.mjs');
 assert.doesNotMatch(text,/cases\s*=\s*\[[^\]]*sendmail-cron/);
 assert.match(text,/\/v2\/api\/categories\/count/);
 assert.match(text,/--http-safe/);
});
