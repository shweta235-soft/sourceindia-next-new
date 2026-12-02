/** BULK207 - contract audit, no execution of original or native write routes. */
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {BULK,loadBatch,routeFile,exportedMethod,selection} from './bulk207-contract.mjs';
const auditPath='migration/reports/bulk203-master-cutover-audit.json';
if(!existsSync(auditPath))throw Error(`Missing ${auditPath}. Run existing BULK203 audit first.`);
const audit=JSON.parse(readFileSync(auditPath,'utf8'));
const routes=loadBatch(audit);
const detail=[];
for(const r of routes){
 const file=routeFile(r.path);
 if(!existsSync(file))throw Error(`Missing native route: ${file}`);
 const source=readFileSync(file,'utf8');
 if(!exportedMethod(source,r.method))throw Error(`No exported ${r.method} in ${file}`);
 const flags=[];
 if(/localLegacyExpressBridge|legacyExpressBridgeRequest/.test(source))flags.push('LEGACY_BRIDGE_IMPORT');
 if(/\b501\b|NOT_IMPLEMENTED|not implemented/i.test(source))flags.push('ROUTE_POSSIBLE_501');
 if(r.method==='GET'&&r.path.replace(/\/$/,'')==='/v2/api/keywords/all')flags.push('LEGACY_GET_ALL_MAY_WRITE_DO_NOT_HTTP_PROBE');
 detail.push({method:r.method,path:r.path,module:r.module,source:file,audit_flags:r.flags,source_flags:flags,method_export:'PRESENT',behavioral_parity:'UNVERIFIED',write_test:'NOT_PERFORMED'});
}
if(detail.some(x=>x.path.startsWith('/v2/api/keywords/'))){
 for(const file of ['src/lib/localBulk163Keywords.ts','src/lib/localBulk164Keywords.ts']){
  if(!existsSync(file))throw Error(`Missing Keywords helper: ${file}`);
 }
 const helper=readFileSync('src/lib/localBulk163Keywords.ts','utf8');
 if(/kind===['"]all['"]/.test(helper)&&/\b501\b/.test(helper)) {
   for(const row of detail)if(row.path.replace(/\/$/,'')==='/v2/api/keywords/all')row.source_flags.push('NATIVE_501_INTENTIONAL_MUTATION_BLOCK');
 }
}
const probes=selection(routes);
const next=audit.batches?.find(x=>x.id==='BULK208');
const result={bulk:BULK,source:auditPath,original_express_registrations:516,operations:detail.length,read_operations:detail.filter(x=>x.method==='GET').length,write_operations_deferred:detail.filter(x=>x.method!=='GET').length,safe_get_probes:probes.length,review:'STATIC_EXPORT_COVERAGE_ONLY',behavioral_parity:'UNVERIFIED',authorized_write_parity:'DEFERRED',legacy_mutating_get_all_not_probed:true,original_react_changes:0,db_changes:0,rows:detail,next_batch:next?{id:next.id,routes:next.routes.map(x=>({method:x.method,path:x.path,module:x.module}))}:null};
mkdirSync('migration/reports',{recursive:true});
writeFileSync('migration/reports/bulk207-review.json',JSON.stringify(result,null,2)+'\n');
writeFileSync('migration/reports/bulk207-review.md',[
 '# BULK207: audited 12-route method/path review','',`Native exports: ${detail.length}/12`,`GET methods: ${result.read_operations}`,`Write methods deferred: ${result.write_operations_deferred}`,`Approved safe GET probes: ${probes.length}`,'',
 ...detail.map(r=>`- ${r.method} \`${r.path}\` (${r.module}) — export present, behavioral parity unverified${r.source_flags.length?'; flags: '+r.source_flags.join(', '):''}`),
 '', '**Safety:** No original React, schema, data, API helper, or write endpoint changed. Existing QA write gates retained.',
 'GET /keywords/all is not considered safe because the original operation may synchronize data. Do not probe it without isolated QA.',
 'This is a coverage review, not proof of 516/516 behavioral parity.',
 '',next?`Next batch: ${next.id}`:'BULK208 not in the current audit',
 ...next?.routes?.map(r=>`- ${r.method} \`${r.path}\``)||[],
 ''].join('\n'));
console.log(`BULK207 STRUCTURAL REVIEW PASS: ${detail.length}/12 method/path exports; ${result.read_operations} GET, ${result.write_operations_deferred} writes deferred; ${probes.length} approved GET probes.`);
console.log('Reports: migration/reports/bulk207-review.{json,md}');
console.log('No write HTTP executed. Behavioral/auth parity and original Express comparison UNVERIFIED.');
if(next){console.log(`NEXT ${next.id} (${next.routes.length} operations):`);for(const r of next.routes)console.log(` ${r.method} ${r.path}`);}else console.log('NEXT BULK208 not found in audit; not guessing.');
