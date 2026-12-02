/** Verify 12 present route exports; DO NOT execute API writes or touch original React. */
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {BULK,loadBatch,routeFile,methodExported,approvedProbes} from './bulk209-contract.mjs';
const auditPath='migration/reports/bulk203-master-cutover-audit.json';
if(!existsSync(auditPath))throw Error('Missing local source audit '+auditPath);
const audit=JSON.parse(readFileSync(auditPath,'utf8'));
const routes=loadBatch(audit),rows=[];
for(const r of routes){
 const path=routeFile(r.path);
 if(!existsSync(path))throw Error('Missing Next.js route: '+path);
 const code=readFileSync(path,'utf8');
 if(!methodExported(code,r.method))throw Error('Missing '+r.method+' export in '+path);
 const hints=[];
 if(/localLegacyExpressBridge|legacyExpressBridgeRequest|legacyExpressBridge/i.test(code))hints.push('POSSIBLE_LEGACY_BRIDGE');
 if(/\b501\b|not implemented/i.test(code))hints.push('POSSIBLE_NOT_IMPLEMENTED');
 rows.push({method:r.method,path:r.path,module:r.module,route_file:path,export:'PRESENT',audit_flags:r.flags,source_hints:hints,behavioral_parity:'NOT_PROVEN',write_execution:'NOT_EXECUTED'});
}
const helpers=['src/lib/localBulk171Sellers.ts','src/lib/localBulk172SellerMail.ts'];
for(const file of helpers)if(!existsSync(file))throw Error('Missing expected prior native helper: '+file);
const next=audit.batches?.find(b=>b.id==='BULK210');
const summary={batch:BULK,audit_source:auditPath,original_registered_operations:516,checked:rows.length,read_operations:rows.filter(r=>r.method==='GET').length,write_operations:rows.filter(r=>r.method!=='GET').length,approved_get_probes:approvedProbes(routes).length,source_export_check:'PASS',behavioral_parity:'UNVERIFIED',authorized_writes:'DEFERRED_QA_ONLY',http_writes_sent:0,database_changes:0,react_source_changes:0,notes:['Sellers anonymous auth checks are not evidence of authenticated parity.','PIN lookup is not probed because it may access an external service.','Unbounded location collections are not called during smoke testing.'],routes:rows,next_batch:next?{id:next.id,routes:next.routes.map(r=>({method:r.method,path:r.path,module:r.module}))}:null};
mkdirSync('migration/reports',{recursive:true});
writeFileSync('migration/reports/bulk209-review.json',JSON.stringify(summary,null,2)+'\n');
const md=['# BULK209 Sellers + Location: 12 route static review','',`Exports present: ${rows.length}/12`,`GET: ${summary.read_operations} | POST (not executed): ${summary.write_operations}`,`Approved safe GET probes: ${summary.approved_get_probes}`,'',...rows.map(r=>`- ${r.method} \`${r.path}\` — export present; behavioral parity unverified`),'','No HTTP write, mail, upload, PIN lookup, DB mutation or React modifications performed.','',next?`## NEXT ${next.id} — ${next.routes.length} operations`:'## NEXT BULK210 not found in local audit',...(next?.routes.map(r=>`- ${r.method} \`${r.path}\` (${r.module})`)||[]),''];
writeFileSync('migration/reports/bulk209-review.md',md.join('\n'));
console.log(`BULK209 STATIC REVIEW PASS: exports=${rows.length}/12 GET=${summary.read_operations} WRITE=${summary.write_operations}; safe GET probes=${summary.approved_get_probes}`);
console.log('Reports: migration/reports/bulk209-review.{json,md}');
console.log('Static exports do not prove Express behavioral parity. No writes sent.');
if(next){console.log(`NEXT ${next.id}:`);for(const r of next.routes)console.log(` ${r.method} ${r.path} (${r.module})`);}else console.log('NEXT BULK210 missing in master audit; do not guess routes.');
