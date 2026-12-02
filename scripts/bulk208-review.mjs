/** Verify exact 12 preexisting method/path exports; never invoke a write handler. */
import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {BULK,loadBatch,routeFile,methodExported,safeProbes} from './bulk208-contract.mjs';
const source='migration/reports/bulk203-master-cutover-audit.json';
if(!existsSync(source))throw Error('Missing BULK203 audit report.');
const audit=JSON.parse(readFileSync(source,'utf8'));
const routes=loadBatch(audit), rows=[];
for(const r of routes){
 const file=routeFile(r.path);
 if(!existsSync(file))throw Error('Missing native route file: '+file);
 const code=readFileSync(file,'utf8');
 if(!methodExported(code,r.method))throw Error('Missing exported '+r.method+' in '+file);
 const sourceFlags=[];
 if(/localLegacyExpressBridge|legacyExpressBridgeRequest|\.\.\.legacy/.test(code))sourceFlags.push('POSSIBLE_LEGACY_BRIDGE');
 if(/\b501\b|not implemented/i.test(code))sourceFlags.push('POSSIBLE_NOT_IMPLEMENTED');
 if(!/['"]@\/lib\//.test(code))sourceFlags.push('CHECK_HANDLER_DELEGATION');
 rows.push({method:r.method,path:r.path,module:r.module,route_file:file,audit_flags:r.flags,source_flags:sourceFlags,export:'PRESENT',behavioral_parity:'UNVERIFIED',write_test:'NOT_EXECUTED'});
}
// Inventory only. Presence of a helper or guard string is NOT proof of behavior.
const nativeHelpers=['src/lib/localBulk163Keywords.ts','src/lib/localBulk164Keywords.ts','src/lib/localBulk170Sellers.ts','src/lib/localBulk171Sellers.ts','src/lib/localBulk172SellerMail.ts'];
for(const helper of nativeHelpers)if(!existsSync(helper))throw Error('Missing previously installed helper: '+helper);
const writes=rows.filter(r=>r.method!=='GET'), reads=rows.filter(r=>r.method==='GET');
const guardEvidence={};
for(const helper of nativeHelpers){const txt=readFileSync(helper,'utf8');guardEvidence[helper]={has401Hint:/\b401\b/.test(txt),hasQAdenyHint:/\b403\b/.test(txt)&&/QA|sandbox|qa|test/i.test(txt)};}
const probes=safeProbes(routes);
const next=audit.batches?.find(x=>x.id==='BULK209');
const result={batch:BULK,source,original_registration_count:516,operations:rows.length,read_count:reads.length,write_count:writes.length,read_http_approved:probes.length,native_exports:'PRESENT',behavioral_parity:'UNVERIFIED',write_parity:'DEFERRED_ISOLATED_QA',changes_to_original_react:0,changes_to_database:0,source_helpers_heuristics_not_proof:guardEvidence,rows,next_batch:next?{id:next.id,routes:next.routes.map(x=>({method:x.method,path:x.path,module:x.module}))}:null};
mkdirSync('migration/reports',{recursive:true});
writeFileSync('migration/reports/bulk208-review.json',JSON.stringify(result,null,2)+'\n');
const doc=['# BULK208 — Keywords + Sellers (12 existing route operations)','',
 `Static route method exports present: ${rows.length}/12`, `GET: ${reads.length}`,`Write methods (not executed): ${writes.length}`,`Allowed safe GET probes: ${probes.length}`,'',
 ...rows.map(r=>`- ${r.method} \`${r.path}\` — export present; behavioral parity unverified${r.source_flags.length?'; hints: '+r.source_flags.join(', '):''}`),
 '', 'No POST/PUT/PATCH/DELETE HTTP calls, DB migrations, file uploads or mail operations were performed.',
 'The audit flags are source-review candidates, not proof of broken APIs or full parity.',
 '',next?`NEXT ${next.id} (${next.routes.length} operations)`:'NEXT BULK209 absent from audit',
 ...(next?.routes?.map(r=>`- ${r.method} \`${r.path}\``)||[]),''];
writeFileSync('migration/reports/bulk208-review.md',doc.join('\n'));
console.log(`BULK208 STATIC REVIEW PASS: ${rows.length}/12 operations; GET=${reads.length} WRITE=${writes.length}; safe GET probes=${probes.length}.`);
console.log('Reports: migration/reports/bulk208-review.{json,md}');
console.log('Static exports are not proof of exact Express behavioral parity. No write HTTP sent.');
if(next){console.log(`NEXT ${next.id}:`);for(const x of next.routes)console.log(' '+x.method+' '+x.path);}else console.log('NEXT BULK209 not present in local report.');
