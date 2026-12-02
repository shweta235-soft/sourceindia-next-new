/** BULK197: read-only investigation of the five remaining Express method/path gaps.
 * Does NOT modify src/, original Express, DB, schema, or converted modules.
 * Only writes a JSON diagnostic report in migration/reports.
 */
import {readFileSync, existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {resolve, join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

export const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const OUTFILE=join(PROJECT,'migration','reports','bulk197-alias-resolution.json');
const full=(p)=>join(PROJECT,p);
const read=(p)=>existsSync(full(p))?readFileSync(full(p),'utf8'):null;
const routed=(path,method)=>{
 const source=read(path);
 if(source===null)return {found:false,method:false};
 const escaped=method.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const own=new RegExp('\\bexport\\s+(?:(?:async\\s+)?function\\s+|(?:const|let|var)\\s+)'+escaped+'\\b');
 const named=/\bexport\s*\{([^}]+)\}/g;
 let present=own.test(source),match;
 while((match=named.exec(source))){
  for(const part of match[1].split(','))if(part.trim().split(/\s+as\s+/i).at(-1)?.trim()===method)present=true;
 }
 return {found:true,method:present};
};
const GAPS=[
 {method:'POST',path:'/v2/api/faqcategories/',native:'src/app/v2/api/faqcategories/route.ts',alternate:'src/app/v2/api/faq_categories/route.ts',alternateMethod:'POST',kind:'FAQ_CATEGORY_ALIAS'},
 {method:'PUT',path:'/v2/api/faqcategories/:id',native:'src/app/v2/api/faqcategories/[id]/route.ts',alternate:'src/app/v2/api/faq_categories/[id]/route.ts',alternateMethod:'PUT',kind:'FAQ_CATEGORY_ALIAS'},
 {method:'DELETE',path:'/v2/api/faqcategories/:id',native:'src/app/v2/api/faqcategories/[id]/route.ts',alternate:'src/app/v2/api/faq_categories/[id]/route.ts',alternateMethod:'DELETE',kind:'FAQ_CATEGORY_ALIAS'},
 {method:'PATCH',path:'/v2/api/faqcategories/:id/status',native:'src/app/v2/api/faqcategories/[id]/status/route.ts',alternate:'src/app/v2/api/faq_categories/[id]/status/route.ts',alternateMethod:'PATCH',kind:'FAQ_CATEGORY_ALIAS'},
 {method:'GET',path:'/v2/api/membership_plans/',native:'src/app/v2/api/membership_plans/route.ts',alternate:'src/app/v2/api/membership_plan/route.ts',alternateMethod:'GET',kind:'MEMBERSHIP_PLANS_DISTINCT'},
];
export {GAPS};
const REPORT_PATH='migration/reports/bulk196-full-method-coverage.json';
export function audit(){
 const raw=read(REPORT_PATH);if(raw===null)throw Error('BULK196 report missing; run node scripts/bulk196-inventory.mjs');
 const main=JSON.parse(raw);const rows=main.rows??[];
 if(rows.length!==516||main.counts?.express_registrations!==516)throw Error('Original 516-route baseline missing or changed');
 const originalFaqRoutes=read('legacy/sourceindia-express/routes/faqCategoryRoutes.js');
 const originalMembershipPlural=read('legacy/sourceindia-express/controllers/membershipPlansController.js');
 const originalMembershipSingular=read('legacy/sourceindia-express/controllers/membershipPlanController.js');
 const singularService=read('src/lib/localBulk141MembershipPlans.ts');
 const sourceAvailable={faq_router:originalFaqRoutes!==null,membership_plans_controller:originalMembershipPlural!==null,membership_plan_controller:originalMembershipSingular!==null,member_native_helper:singularService!==null};
 const findings=GAPS.map(g=>{
  const entry=rows.find(r=>r.method===g.method&&r.path.replace(/\/$/,'')===g.path.replace(/\/$/,''));
  if(!entry)throw Error('Missing Express registration '+g.method+' '+g.path);
  const primary=routed(g.native,g.method),alt=routed(g.alternate,g.alternateMethod);
  const missing=entry.category==='NO_NATIVE_METHOD'||entry.category==='PROXY_OR_INCOMPLETE';
  let verdict;
  if(!missing)verdict='ALREADY_COVERED_BY_WORKING_TREE';
  else if(!alt.method)verdict='MISSING_NATIVE_AND_NO_CONFIRMED_ALTERNATE';
  else if(g.kind==='FAQ_CATEGORY_ALIAS')verdict='MISSING_LEGACY_PATH__UNDERSCORE_WRITE_HANDLER_PRESENT';
  else verdict='MISSING_DISTINCT_LEGACY_PATH__SINGULAR_GET_IS_NOT_EQUIVALENT';
  return {...g,express_router:entry.express_router,express_status:entry.category,exact_native:primary,alternate_native:alt,verdict};
 });
 const faqSlash=rows.filter(r=>r.path.startsWith('/v2/api/faqcategories/'));
 const faqUnder=rows.filter(r=>r.path.startsWith('/v2/api/faq_categories/'));
 const routerSame=faqSlash.length===7&&faqUnder.length===7&&faqSlash.every(r=>r.express_router==='faqCategoryRoutes.js')&&faqUnder.every(r=>r.express_router==='faqCategoryRoutes.js');
 const pluralFilter=!!originalMembershipPlural&&/\bis_delete\b/.test(originalMembershipPlural)&&/whereCondition\.is_delete/.test(originalMembershipPlural)&&/\[['"]id['"],\s*['"]ASC['"]\]/.test(originalMembershipPlural);
 const singularHasGetStatus=!!singularService&&singularService.includes('export async function listMembershipPlans')&&singularService.includes('getStatus:');
 const report={generated_at:new Date().toISOString(),purpose:'Read-only BULK197 gap resolution',baseline:main.counts, source_available:sourceAvailable,express_faq_mounts_same_router:routerSame,
  membership_plans_original_filter_by_is_delete:pluralFilter,
  membership_plan_singular_augments_getStatus:singularHasGetStatus,
  risk_note:'The plural Membership Plans GET is NOT proven equivalent to singular GET: original plural allows is_delete filtering and does not append getStatus; do not blindly alias.',
  exact_paths_still_missing:findings.filter(f=>f.express_status==='NO_NATIVE_METHOD'||f.express_status==='PROXY_OR_INCOMPLETE').length,
  faq_alias_candidates:findings.filter(f=>f.verdict==='MISSING_LEGACY_PATH__UNDERSCORE_WRITE_HANDLER_PRESENT').length,
  behavior_distinct_candidates:findings.filter(f=>f.verdict==='MISSING_DISTINCT_LEGACY_PATH__SINGULAR_GET_IS_NOT_EQUIVALENT').length,
  findings,limitations:['No changes made to completed/excluded modules.','Native exported-method presence is not full Express behavioral parity.','Authorization, data, uploads and actual write correctness require separate QA checks.']};
 mkdirSync(dirname(OUTFILE),{recursive:true});writeFileSync(OUTFILE,JSON.stringify(report,null,2)+'\n');return report;
}
const called=process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(called){
 try{
  const r=audit();
  console.log('BULK197: Original Express registrations: '+r.baseline.express_registrations);
  console.log('BULK197: Native methods at last live scan: '+r.baseline.native_method_present);
  console.log('BULK197: Exact legacy method/path gaps: '+r.exact_paths_still_missing);
  for(const f of r.findings)console.log('  '+f.method.padEnd(6)+' '+f.path+' -> '+f.verdict);
  console.log('FAQ aliases: '+r.faq_alias_candidates+'; membership behavior-distinct: '+r.behavior_distinct_candidates);
  console.log('Report: migration/reports/bulk197-alias-resolution.json');
  if(!r.express_faq_mounts_same_router||!r.membership_plans_original_filter_by_is_delete)console.log('WARNING: Express source parity evidence missing or changed — inspect before any routing edits.');
  console.log('READ-ONLY: no existing source/DB/schema modified.');
 }catch(e){console.error('BULK197 audit FAILED: '+e.message);process.exitCode=1;}
}
