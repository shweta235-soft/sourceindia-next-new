/** BULK200 master remediation index — analyzes ALL 516 registrations and frontend
 * call sites; NO HTTP, no imports of server code, no DB operations, no source edits.
 * Findings are evidence candidates, not proof of a reachable failure.
 */
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,statSync} from 'node:fs';
import {resolve,join,dirname,relative,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const REPORT=join(ROOT,'migration','reports','bulk199-master-parity.json');
const DEST=join(ROOT,'migration','reports');
const METHOD=new Set(['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS']);
const EXCLUDED_MODULES=new Set(['home_banners','tickets','front_menu','settings','membership_plan','membership_plans','emails','interest_categories','interest_subcategories','newsletter_circulars','registrations','user_activity','seller_mail_histories','sub_admin','sub_categories','faq_categories','faqcategories']);
const sourceRe=/\.(?:ts|tsx|js|jsx|mjs)$/;
const fileScan=(file)=>{try{const s=readFileSync(join(ROOT,file),'utf8');return {
 direct_501:/\b(?:501|NOT_IMPLEMENTED|TODO_IMPLEMENT|IMPLEMENT_ME)\b|not implemented/i.test(s),
 direct_bridge:/legacyExpressBridgeRequest|localLegacyExpressBridge|\[\.\.\.legacy\]/.test(s),
 direct_remote:/NEXT_PUBLIC_API_BASE_URL|process\.env\.(?:API_BASE_URL|LIVE_API_BASE_URL|REMOTE_API_URL)|https?:\/\/(?:api\.)/i.test(s),
 incomplete_marker:/\b(?:TODO|FIXME|TBD|IMPLEMENT_ME|NOT_IMPLEMENTED)\b|(?:parity|verification)\s+(?:is\s+)?pending|not\s+(?:yet\s+)?implemented|requires\s+verified|unconverted\s+handler/i.test(s),
 };}catch{return {unreadable:true};}};
const moduleOf=(path)=>{const m=String(path).match(/^\/v2\/api\/([^/]+)/);return m?m[1]:'other';};
const unique=(x)=>[...new Set(x)];
export function remediationRows(master){
 if(master?.counts?.original!==516||!Array.isArray(master.rows)||master.rows.length!==516)
  throw Error('BULK200 requires the complete fresh BULK199 516-row JSON report.');
 return master.rows.map((r,index)=>{
  if(r.row!==index+1||!METHOD.has(r.method)||!String(r.path).startsWith('/v2/api/'))
   throw Error(`Invalid original ledger row ${index+1}`);
  const files=Array.isArray(r.handler_files)?r.handler_files.filter(x=>typeof x==='string'&&x.startsWith('src/')):[];
  const direct=files.map(file=>({file,...fileScan(file)}));
  const staticSignals=Array.isArray(r.static_evidence?.signals)?r.static_evidence.signals:[];
  const direct501=direct.some(x=>x.direct_501),directBridge=direct.some(x=>x.direct_bridge),directRemote=direct.some(x=>x.direct_remote),directIncomplete=direct.some(x=>x.incomplete_marker);
  const hints=unique([
   ...(r.native_coverage!=='NATIVE_METHOD_PRESENT'&&r.native_coverage!=='EXPLICIT_REWRITE_TO_NATIVE'?['STRUCTURAL_GAP']:[]),
   ...(direct501?['DIRECT_HANDLER_501_OR_PLACEHOLDER_TEXT']:[]),
   ...(directBridge?['DIRECT_LEGACY_BRIDGE_REFERENCE']:[]),
   ...(directRemote?['DIRECT_REMOTE_OR_ENV_REFERENCE']:[]),
   ...(directIncomplete?['DIRECT_POSSIBLE_INCOMPLETE_HANDLER']:[]),
   ...staticSignals.map(x=>`INDIRECT_${x}`),
   ...(r.static_evidence?.scan_truncated?['DEPENDENCY_SCAN_TRUNCATED']:[])
  ]);
  const module=moduleOf(r.path);
  const score=(hints.includes('STRUCTURAL_GAP')?100:0)+(direct501?40:0)+(directBridge?38:0)+(directRemote?32:0)
   +(directIncomplete?24:0)+(staticSignals.includes('POSSIBLE_501_OR_PLACEHOLDER')?15:0)
   +(staticSignals.some(x=>x.includes('PROXY')||x.includes('BRIDGE'))?12:0)
   +(r.risk==='UNSAFE_GET_OR_EXTERNAL_EFFECT'?5:0);
  return {row:r.row,method:r.method,path:r.path,module,risk:r.risk,
   status:hints.length?'REVIEW_REQUIRED':'UNVERIFIED_NO_STATIC_SIGNAL',
   evidence_strength:direct501||directBridge?'DIRECT_TEXT_EVIDENCE_NOT_EXECUTION':staticSignals.length?'POSSIBLE_INDIRECT_SIGNAL':'NONE',
   source_files:files,static_hints:hints,priority_score:score,
   exclusion_review_only:EXCLUDED_MODULES.has(module),
   behavioral_parity:'NOT_VERIFIED'};
 });
}
function walk(dir,files=[]){
 if(!existsSync(dir))return files;
 for(const ent of readdirSync(dir,{withFileTypes:true})){
  if(ent.name==='node_modules'||ent.name==='.next'||ent.name==='.git'||ent.name==='legacy')continue;
  const p=join(dir,ent.name);if(ent.isDirectory())walk(p,files);
  else if(ent.isFile()&&sourceRe.test(ent.name))files.push(p);
 }
 return files;
}
export function frontendDependencies(projectRoot=ROOT){
 const spots=[];
 for(const folder of ['src/components','src/app','src/lib'])for(const abs of walk(join(projectRoot,folder))){
  const rel=relative(projectRoot,abs).replaceAll('\\','/');
  if(/\/api\//.test(rel)||/\/v2\/api\//.test(rel)||/\.test\./.test(rel))continue;
  let text;try{if(statSync(abs).size>1024*1024)continue;text=readFileSync(abs,'utf8');}catch{continue;}
  const kinds=[];
  if(/NEXT_PUBLIC_API_BASE_URL|NEXT_PUBLIC_LIVE_API|LEGACY_API_(?:URL|BASE)/i.test(text))kinds.push('LEGACY_OR_REMOTE_ENV_URL');
  if(/localLegacyExpressBridge|legacyExpressBridgeRequest/.test(text))kinds.push('LEGACY_BRIDGE_IMPORT');
  if(/https?:\/\/(?:[^\s'"`]*\.)?sourceindia[^\s'"`]*/i.test(text))kinds.push('HARDCODED_SOURCEINDIA_URL');
  if(/https?:\/\/(?:localhost|127\.0\.0\.1):(?:4000|5000|8000|8080)\b/i.test(text))kinds.push('HARDCODED_BACKEND_PORT');
  if(kinds.length)spots.push({file:rel,signals:kinds});
 }
 for(const name of ['src/proxy.ts','next.config.ts']){
  const abs=join(projectRoot,name);if(!existsSync(abs))continue;
  const body=readFileSync(abs,'utf8');const signals=[];
  if(/legacyExpressBridgeRequest|localLegacyExpressBridge|\[\.\.\.legacy\]/.test(body))signals.push('SERVER_LEGACY_BRIDGE');
  if(/NEXT_PUBLIC_API_BASE_URL|LIVE_API_BASE_URL|LEGACY_API_URL/.test(body))signals.push('REMOTE_API_CONFIG');
  if(signals.length)spots.push({file:name,signals});
 }
 return spots.sort((a,b)=>a.file.localeCompare(b.file));
}
export function makeBatches(rows,max=12){
 if(!Number.isInteger(max)||max<1||max>12)throw Error('Batch max must be 1..12');
 const matches=rows.filter(r=>r.static_hints.length>0).sort((a,b)=>b.priority_score-a.priority_score||a.module.localeCompare(b.module)||a.path.localeCompare(b.path));
 // Group by module for focused fixes, with a separate review-only lane for excluded modules.
 const groups=new Map();
 for(const row of matches){const key=(row.exclusion_review_only?'EXCLUDED:':'')+row.module;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
 const batches=[];
 for(const [module,group] of [...groups.entries()].sort((a,b)=>Math.max(...b[1].map(r=>r.priority_score))-Math.max(...a[1].map(r=>r.priority_score)))){
  for(let i=0;i<group.length;i+=max)batches.push({batch_id:`REVIEW-${String(batches.length+1).padStart(3,'0')}`,module,
   routes:group.slice(i,i+max).map(r=>({method:r.method,path:r.path,priority_score:r.priority_score,static_hints:r.static_hints})),
   requires_source_inspection:true,requires_authorized_write_verification:group.slice(i,i+max).some(x=>x.risk!=='READ_CANDIDATE_UNVERIFIED')});
 }
 return batches;
}
export function scanBackendFiles(projectRoot=ROOT,routeRows=[]){
 const scanRoots=['src/app/v2/api','src/app/api','src/app/admin/api','src/lib'];
 const matches=[];
 const sourceFiles=unique(scanRoots.flatMap(dir=>walk(join(projectRoot,dir))).map(p=>relative(projectRoot,p).replaceAll('\\','/')));
 for(const file of sourceFiles){
  const hints=fileScanFromRoot(projectRoot,file);const flags=[];
  if(hints.direct_501)flags.push('501_OR_PLACEHOLDER_SOURCE_TEXT');
  if(hints.incomplete_marker)flags.push('POSSIBLE_INCOMPLETE_HANDLER_SOURCE_TEXT');
  if(hints.direct_bridge)flags.push('LEGACY_BRIDGE_FALLBACK_REFERENCE');
  if(hints.direct_remote)flags.push('REMOTE_API_DEPENDENCY_REFERENCE');
  if(flags.length){
   const related=routeRows.filter(x=>x.source_files.includes(file)).map(x=>`${x.method} ${x.path}`);
   matches.push({file,signals:flags,direct_route_references:related.slice(0,20),
    possible_unowned_helper_or_shared_file:related.length===0});
  }
 }
 for(const extra of ['src/proxy.ts','next.config.ts']){
  const abs=join(projectRoot,extra);if(!existsSync(abs))continue;
  const s=readFileSync(abs,'utf8');const signals=[];
  if(/legacyExpressBridgeRequest|localLegacyExpressBridge|\[\.\.\.legacy\]/.test(s))signals.push('LEGACY_BRIDGE_OR_FALLBACK');
  if(/LEGACY_API|LIVE_API_BASE_URL|NEXT_PUBLIC_API_BASE_URL|rewrites\(/.test(s))signals.push('EXTERNAL_API_OR_REWRITE_CANDIDATE');
  if(signals.length)matches.push({file:extra,signals,direct_route_references:[],possible_unowned_helper_or_shared_file:true});
 }
 return matches.sort((a,b)=>a.file.localeCompare(b.file));
}
function fileScanFromRoot(projectRoot,file){
 try{const s=readFileSync(join(projectRoot,file),'utf8');return {
  direct_501:/\b(?:501|NOT_IMPLEMENTED|TODO_IMPLEMENT|IMPLEMENT_ME)\b|not implemented/i.test(s),
  direct_bridge:/legacyExpressBridgeRequest|localLegacyExpressBridge|\[\.\.\.legacy\]/.test(s),
  direct_remote:/NEXT_PUBLIC_API_BASE_URL|process\.env\.(?:API_BASE_URL|LIVE_API_BASE_URL|REMOTE_API_URL)|https?:\/\/(?:api\.)/i.test(s),
  incomplete_marker:/\b(?:TODO|FIXME|TBD|IMPLEMENT_ME|NOT_IMPLEMENTED)\b|(?:parity|verification)\s+(?:is\s+)?pending|not\s+(?:yet\s+)?implemented|requires\s+verified|unconverted\s+handler/i.test(s)
 };}catch{return {};}
}
function markdown(out){
 const lines=['# BULK200 — Exhaustive 516-route remediation worklist','',
  `Generated: ${out.generated_at}`,'',
  `Original Express registrations reviewed: **${out.counts.total} / 516**`,
  `Routes with review signals: **${out.counts.with_evidence_signals}**`,
  `Routes with direct handler placeholder text: **${out.counts.direct_501_text}**`,
  `Routes with direct bridge references: **${out.counts.direct_legacy_bridge}**`,
  `Routes with indirect placeholder hints: **${out.counts.indirect_501_hint}**`,
  `Frontend source files with possible legacy/remote references: **${out.counts.frontend_files_flagged}**`,
  `Backend files with possible 501/incomplete/proxy markers: **${out.counts.backend_files_flagged}**`,
  `Prioritized review batches (up to 12 routes each): **${out.batches.length}**`,
  '', 'All findings are *static source signals*, not proof of reachable HTTP 501 or behavior mismatch.',
  'Behavioral parity remains unverified until safe Express-vs-Next comparison and isolated QA tests.',
  'Previously converted modules are excluded from automatic changes; exclusion-listed modules are REVIEW ONLY.',
  '', '## Prioritized batches (max 12 operations each)',''];
 for(const b of out.batches){lines.push(`### ${b.batch_id}: ${b.module} (${b.routes.length} operations)`,'');
  for(const r of b.routes)lines.push(`- ${r.method} \`${r.path}\` — ${r.static_hints.join(', ')}`);lines.push('');}
 lines.push('## Frontend cutover candidates (do not switch automatically)','');
 for(const f of out.frontend_legacy_candidates)lines.push(`- \`${f.file}\` — ${f.signals.join(', ')}`);
 lines.push('','## Source-file follow-up (not automatic proof of broken routes)','');
 for(const f of out.backend_source_findings)lines.push(`- \`${f.file}\` — ${f.signals.join(', ')}`);
 lines.push('','## Native-only cutover gates','',
  '1. Remove confirmed runtime 501 and legacy bridges with source-level proof per route.',
  '2. Run authenticated read comparisons against isolated equal database snapshots.',
  '3. Verify write routes, uploads, OTP and email only in disposable QA using explicit credentials and local sinks.',
  '4. Audit frontend call sites and API base selection; switch one module at a time to same-origin /v2/api or /api/local.',
  '5. Re-run next build, contract tests, network smoke and final master report before removing catch-all legacy bridge.',
  '','JSON source: `migration/reports/bulk200-remediation-worklist.json`','');
 return lines.join('\n');
}
export function run(){
 if(!existsSync(REPORT))throw Error('Run node scripts/bulk199-master-parity.mjs first; BULK199 report missing.');
 const original=JSON.parse(readFileSync(REPORT,'utf8'));const rows=remediationRows(original);
 const frontend=frontendDependencies();const batches=makeBatches(rows,12);
 const backend=scanBackendFiles(ROOT,rows);
 const out={version:1,generated_at:new Date().toISOString(),source:'migration/reports/bulk199-master-parity.json',
  counts:{total:rows.length,with_evidence_signals:rows.filter(r=>r.static_hints.length).length,
   direct_501_text:rows.filter(r=>r.static_hints.includes('DIRECT_HANDLER_501_OR_PLACEHOLDER_TEXT')).length,
   direct_legacy_bridge:rows.filter(r=>r.static_hints.includes('DIRECT_LEGACY_BRIDGE_REFERENCE')).length,
   indirect_501_hint:rows.filter(r=>r.static_hints.includes('INDIRECT_POSSIBLE_501_OR_PLACEHOLDER')).length,
   frontend_files_flagged:frontend.length,backend_files_flagged:backend.length},
  warnings:['Static signals are not confirmed runtime errors.',
   'Some direct 501 text may be unreachable.',
   'No source files were modified; no API calls or writes were performed.',
   'Do not disable the legacy bridge until frontend calls and full parity are verified.'],
  rows,frontend_legacy_candidates:frontend,backend_source_findings:backend,batches};
 mkdirSync(DEST,{recursive:true});
 writeFileSync(join(DEST,'bulk200-remediation-worklist.json'),JSON.stringify(out,null,2)+'\n');
 writeFileSync(join(DEST,'bulk200-remediation-worklist.md'),markdown(out));
 console.log(`BULK200 / 516-route scan: ${rows.length} routes; ${out.counts.with_evidence_signals} possible review candidates.`);
 console.log(`Direct handler 501 text: ${out.counts.direct_501_text}; direct bridge references: ${out.counts.direct_legacy_bridge}; indirect 501 hints: ${out.counts.indirect_501_hint}.`);
 console.log(`Frontend legacy/remote URL candidates: ${frontend.length}; backend source-marker files: ${backend.length}; grouped review batches: ${batches.length} (max 12 routes).`);
 const first=batches.find(b=>!b.module.startsWith('EXCLUDED:'));
 if(first){console.log(`NEXT REVIEW CANDIDATE ${first.batch_id}: ${first.module} (${first.routes.length} routes; static signals only)`);
  for(const entry of first.routes)console.log(`  ${entry.method} ${entry.path}`);}
 console.log('Report: migration/reports/bulk200-remediation-worklist.{json,md}');
 return out;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{run();}catch(err){console.error('BULK200 worklist failed safely: '+String(err?.message??err));process.exitCode=1;}
}
