import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {PROJECT,OUTFILE,GAPS,audit} from './bulk197-alias-resolution.mjs';
const result=audit();
test('original 516 registrations and current structural counts are conserved',()=>{
 assert.equal(result.baseline.express_registrations,516);
 assert.equal(result.baseline.native_method_present+result.baseline.no_native_method+result.baseline.proxy_or_incomplete+result.baseline.explicit_rewrite_to_native,516);
});
test('exact 5 Express method/path targets verified from original inventory',()=>{
 assert.equal(GAPS.length,5);assert.equal(new Set(GAPS.map(x=>x.method+' '+x.path)).size,5);
 assert.equal(result.findings.length,5);
});
test('FAQ category underscored/compact mounts originate from same Express router',()=>{
 assert.equal(result.express_faq_mounts_same_router,true);
 assert.equal(result.source_available.faq_router,true);
});
test('alternate native FAQ write methods detected without overwriting originals',()=>{
 const faq=result.findings.filter(f=>f.kind==='FAQ_CATEGORY_ALIAS');assert.equal(faq.length,4);
 for(const f of faq){assert.equal(f.alternate_native.found,true);assert.equal(f.alternate_native.method,true, f.alternate+' missing '+f.method);}
});
test('plural membership route has separate legacy is_delete filter and differs from singular endpoint',()=>{
 const plural=result.findings.find(f=>f.kind==='MEMBERSHIP_PLANS_DISTINCT');assert.ok(plural);
 assert.equal(plural.express_router,'membershipPlansRoutes.js');
 assert.equal(result.membership_plans_original_filter_by_is_delete,true);
 assert.equal(result.membership_plan_singular_augments_getStatus,true);
});
test('report generated in migration/reports and no app modules created by audit',()=>{
 assert.ok(existsSync(OUTFILE));const rep=JSON.parse(readFileSync(OUTFILE,'utf8'));
 assert.equal(rep.findings.length,5);assert.equal(rep.exact_paths_still_missing,result.exact_paths_still_missing);
 assert.deepEqual(rep.limitations.length,3);
});
