/** Structural and static source review ONLY. No HTTP/DB writes; no existing code modified. */
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs';
import {expected,signature,routeFile} from './bulk206-contract.mjs';
const src='migration/reports/bulk203-master-cutover-audit.json';
if(!existsSync(src))throw Error(`Run BULK203 audit first (missing ${src}).`);
const doc=JSON.parse(readFileSync(src,'utf8'));
if(doc.total_original!==516)throw Error('BULK203 audit count does not match 516 original registrations.');
const batch=doc.batches?.find(x=>x.id==='BULK206');
if(!batch||batch.routes?.length!==12)throw Error('BULK206 worklist missing or wrong size.');
const a=batch.routes.map(signature),b=expected.map(([method,path])=>`${method} ${path}`);
if(a.some((x,i)=>x!==b[i]))throw Error('BULK206 worklist differs from agreed 12-route plan. No report written.');
for(const file of ['src/lib/localBulk161ItemSubcategory.ts','src/lib/localBulk162ItemSubcategoryWrites.ts','src/lib/localBulk163Keywords.ts','legacy/sourceindia-express/routes/itemSubCategoryRoutes.js']){
 if(!existsSync(file))throw Error(`Missing source: ${file}`);
}
const helpers={
 'item-subcategory':'src/lib/localBulk161ItemSubcategory.ts',
 'item-subcategory-write':'src/lib/localBulk162ItemSubcategoryWrites.ts',
 'keywords':'src/lib/localBulk163Keywords.ts'
};
const records=[];
for(const [i,[method,path]] of expected.entries()){
 const file=routeFile(path);if(!existsSync(file))throw Error(`Missing native route ${file}`);
 const source=readFileSync(file,'utf8');
 const exp=new RegExp(`\\bexport\\s+(?:async\\s+)?(?:function|const)\\s+${method}\\b`);
 if(!exp.test(source))throw Error(`Missing native ${method} export: ${file}`);
 const sourceSignals=[];
 if(/localLegacyExpressBridge|legacyExpressBridgeRequest/.test(source))sourceSignals.push('BRIDGE_REFERENCE');
 if(/\b501\b|NOT_IMPLEMENTED|not implemented/i.test(source))sourceSignals.push('PLACEHOLDER_REFERENCE');
 const helper=path.startsWith('/v2/api/keywords/')?helpers.keywords:(path.includes('delete_status')||path.endsWith('/status'))?helpers['item-subcategory-write']:helpers['item-subcategory'];
 const helperSource=readFileSync(helper,'utf8');
 if(/\b501\b|NOT_IMPLEMENTED|not implemented/i.test(helperSource))sourceSignals.push('HELPER_HAS_POSSIBLE_501_OTHER_OPERATION');
 records.push({method,path,module:batch.routes[i]?.module||null,route_file:file,helper_file:helper,export:'PRESENT',source_signals:sourceSignals,
  audit_flags:batch.routes[i]?.flags||[],behavioral_parity:'NOT_VERIFIED',write_executed:false});
}
const next=doc.batches?.find(x=>x.id==='BULK207');
const result={bulk:'BULK206',audit_source:src,expected_total_original:516,operations:records.length,reads:records.filter(x=>x.method==='GET').length,writes_deferred:records.filter(x=>x.method!=='GET').length,review_kind:'Static method/path coverage and QA source markers only',behavioral_parity:'NOT_VERIFIED',write_requests_sent:0,
 warning:'Static exports, hashes, and unauthenticated GET checks cannot establish behavioral parity or authorized write correctness.',rows:records,
 next_batch:next?{id:'BULK207',routes:next.routes?.map(r=>({method:r.method,path:r.path,module:r.module}))}:null};
mkdirSync('migration/reports',{recursive:true});
writeFileSync('migration/reports/bulk206-review.json',JSON.stringify(result,null,2)+'\n');
writeFileSync('migration/reports/bulk206-review.md',[`# BULK206: Item Subcategory + Keywords`,'',`Structural exports: ${records.length}/12`,`Read operations: ${result.reads}`,`Write operations deferred: ${result.writes_deferred}`,'','All methods remain subject to behavioral, auth, schema and parity tests.','',...records.map(r=>`- ${r.method} \`${r.path}\`: native export present; parity unverified${r.source_signals.length?' (static signals: '+r.source_signals.join(', ')+')':''}`),'','BULK207 is determined exclusively from BULK203 audit.','No DB/schema/data, React, or existing native handler edited.'].join('\n')+'\n');
console.log(`BULK206 STRUCTURAL REVIEW PASS: ${records.length}/12 native exports; ${result.reads} GET, ${result.writes_deferred} write operations (NOT executed).`);
console.log('Reports: migration/reports/bulk206-review.{json,md}');
if(next){console.log(`NEXT BULK207 (${next.routes.length} operations):`);for(const r of next.routes)console.log(` ${r.method} ${r.path}`);}else console.log('BULK207 not present in current audit; do not guess module/routes.');
