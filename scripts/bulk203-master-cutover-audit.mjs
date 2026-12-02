/** BULK203 -- read-only full-worktree diagnostic across 516 legacy operations.
 * No HTTP, DB access, SMTP, uploads, or source modifications. Findings are
 * static review candidates, NOT proof of API behavioral parity or failure.
 */
import {existsSync,readFileSync,writeFileSync,mkdirSync,readdirSync,statSync} from 'node:fs';
import {resolve,join,relative,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {remediationRows,frontendDependencies,scanBackendFiles} from './bulk200-remediation-plan.mjs';
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const REPORT=join(ROOT,'migration/reports/bulk199-master-parity.json');
const OUTDIR=join(ROOT,'migration/reports');
const excluded=new Set(['home_banners','tickets','front_menu','settings','membership_plan','membership_plans','emails','interest_categories','interest_subcategories','newsletter_circulars','registrations','user_activity','seller_mail_histories','sub_admin','sub_categories','faq_categories','faqcategories']);
const endpoints=[
 'GET /v2/api/buyers/count','GET /v2/api/buyers/server-side','GET /v2/api/buyers/filtered',
 'GET /v2/api/buyers/get-buyer-sourcing-interests','GET /v2/api/buyers/chart'
];
function walk(folder,out=[]){
 if(!existsSync(folder))return out;
 for(const entry of readdirSync(folder,{withFileTypes:true})){
  if(entry.name==='node_modules'||entry.name==='.next'||entry.name==='.git'||entry.name==='legacy')continue;
  const file=join(folder,entry.name);
  if(entry.isDirectory())walk(file,out);
  else if(entry.isFile()&&/\.(?:ts|tsx|js|jsx|mjs)$/.test(entry.name)&&statSync(file).size<=1024*1024)out.push(file);
 }
 return out;
}
function sourceFlags(body){
 const flags=[];
 if(/(?:\b501\b|not implemented|TODO_IMPLEMENT|NOT_IMPLEMENTED|IMPLEMENT_ME)/i.test(body))flags.push('POSSIBLE_501_OR_PLACEHOLDER');
 if(/\b(?:TODO|FIXME|TBD)\b|requires\s+(?:verified|qa)|not\s+(?:yet\s+)?supported/i.test(body))flags.push('POSSIBLE_INCOMPLETE_HANDLER');
 if(/localLegacyExpressBridge|legacyExpressBridgeRequest|\[\.\.\.legacy\]/i.test(body))flags.push('LEGACY_EXPRESS_BRIDGE');
 if(/NEXT_PUBLIC_API_BASE_URL|LEGACY_API_|LIVE_API_BASE_URL|REMOTE_API_URL|https?:\/\/[^\s'"`]+\/v2\/api\//i.test(body))flags.push('REMOTE_API_ORIGIN');
 return flags;
}
export function compactBatchSizes(count){
 if(!Number.isInteger(count)||count<0)throw Error('Invalid batch count');
 if(!count)return [];
 // All 10-12 where arithmetic allows; otherwise isolate a short final exception.
 for(let groups=Math.ceil(count/12);groups<=Math.floor(count/10);groups++){
  if(groups*10<=count&&groups*12>=count){
   const base=Math.floor(count/groups),extra=count%groups;
   return Array.from({length:groups},(_,i)=>base+(i<extra?1:0));
  }
 }
 if(count<=12)return [count];
 const full=Math.floor(count/12),rem=count%12;
 return [...Array.from({length:full},()=>12),...(rem?[rem]:[])];
}
export function makeBatches(candidates,starting=204){
 const prioritized=[...candidates].sort((a,b)=>b.score-a.score||a.module.localeCompare(b.module)||a.path.localeCompare(b.path));
 const sizes=compactBatchSizes(prioritized.length),out=[];let offset=0;
 for(let i=0;i<sizes.length;i++){
  const routes=prioritized.slice(offset,offset+sizes[i]);offset+=sizes[i];
  out.push({id:`BULK${starting+i}`,type:'REVIEW_THEN_FIX',route_count:routes.length,
    routes:routes.map(r=>({method:r.method,path:r.path,module:r.module,flags:r.flags})),
    write_tests:'ISOLATED_QA_FINAL_PHASE_ONLY',confirmed_broken_routes:0});
 }
 return out;
}
export function analyze(master,backend,frontend,sourceEvidence){
 const all=remediationRows(master);
 const byFile=new Map(sourceEvidence.map(x=>[x.file,x.flags]));
 const rows=all.map(r=>{
  const extra=new Set(r.static_hints);
  const sources=r.source_files||[];
  for(const file of sources)for(const hint of byFile.get(file)||[])extra.add(hint);
  // A route delegating to a shared helper is not automatically an auth gap.
  // These are only candidate source signals, not proof of missing auth.
  if(/^(buyers|sellers|users|enquiries|admin)/.test(r.module)){
   const scripts=sources.map(f=>sourceEvidence.find(x=>x.file===f)).filter(Boolean);
   if(scripts.some(x=>x.hasWeakAuthHint))extra.add('AUTH_SESSION_REVIEW_CANDIDATE');
  }
  const module=r.module,flags=[...extra].sort();
  const score=r.priority_score+(flags.includes('AUTH_SESSION_REVIEW_CANDIDATE')?18:0)+
   (flags.includes('LEGACY_EXPRESS_BRIDGE')?40:0)+(flags.includes('POSSIBLE_501_OR_PLACEHOLDER')?30:0);
  return {row:r.row,method:r.method,path:r.path,module,flags,score,
   excluded_module:excluded.has(module),behavioral_parity:'NOT_VERIFIED',
   source_files:sources};
 });
 const candidates=rows.filter(x=>x.flags.length&&!x.excluded_module);
 const hold=rows.filter(x=>x.flags.length&&x.excluded_module);
 const batches=makeBatches(candidates);
 return {version:1,total_original:rows.length,native_count:rows.filter(x=>!x.flags.includes('STRUCTURAL_GAP')).length,
  candidates:candidates.length,excluded_review_only:hold.length,backend_markers:backend.length,
  frontend_candidates:frontend.length,batches,rows,
  excluded_hold:hold.map(x=>({method:x.method,path:x.path,flags:x.flags})),
  frontend_legacy_candidates:frontend,backend_source_findings:backend,
  warnings:['Static flags are not proven HTTP failures','Session/auth heuristics do not replace authenticated QA parity',
   'Existing excluded modules are review-only','No direct DB or HTTP operations were performed',
   'Legacy catch-all bridge must not be disabled until frontend and all handler parity are verified']};
}
export function run(){
 if(!existsSync(REPORT))throw Error('Fresh BULK199 master report missing. Run: node scripts/bulk199-master-parity.mjs');
 const master=JSON.parse(readFileSync(REPORT,'utf8'));
 if(master?.counts?.original!==516||master.rows?.length!==516)throw Error('Master inventory is not 516 routes');
 const frontend=frontendDependencies(ROOT);
 const backend=scanBackendFiles(ROOT,remediationRows(master));
 const files=[...new Set(['src/app/v2/api','src/app/api','src/app/admin/api','src/lib','src/components'].flatMap(d=>walk(join(ROOT,d))))];
 const evidence=files.map(abs=>{
  const file=relative(ROOT,abs).replaceAll('\\','/');const src=readFileSync(abs,'utf8');
  return {file,flags:sourceFlags(src),hasWeakAuthHint:
   /return\s+[^;]*(?:401|403)|\b(?:401|403)\b/.test(src)&&!/(?:readAdminSession|adminSessionCookie|verifyLocalAuthToken|ownBearer|verifyToken|requireAdmin)/.test(src)};
 });
 const report=analyze(master,backend,frontend,evidence);
 const doc={generated_at:new Date().toISOString(),source_report:'migration/reports/bulk199-master-parity.json',
  ...report,bulK203_routes:endpoints};
 mkdirSync(OUTDIR,{recursive:true});
 writeFileSync(join(OUTDIR,'bulk203-master-cutover-audit.json'),JSON.stringify(doc,null,2)+'\n');
 const md=['# BULK203: 516-route native cutover audit','',
  `Original Express routes: **${report.total_original}**`,
  `Candidate operations (static, NOT confirmed broken): **${report.candidates}**`,
  `Excluded-module review-only operations: **${report.excluded_review_only}**`,
  `Frontend possible remote/legacy URL files: **${report.frontend_candidates}**`,
  `Backend flagged files: **${report.backend_markers}**`,'',
  'No HTTP requests, DB writes, OTP, upload or SMTP operations performed.','',
  '## BULK204+ review/fix batches',''];
 for(const b of report.batches){md.push(`### ${b.id} (${b.route_count} operations)`,'');
  for(const r of b.routes)md.push(`- ${r.method} \`${r.path}\` — ${r.flags.join(', ')}`);md.push('');}
 md.push('## Excluded modules: review only','');for(const r of report.excluded_hold)md.push(`- ${r.method} \`${r.path}\``);
 md.push('','## Frontend dependency candidates','');
 for(const f of frontend)md.push(`- \`${f.file}\`: ${(f.signals||[]).join(', ')}`);
 md.push('','## Cutover gates','',
 '1. Confirm 501/auth flags via source review and authorized read-only HTTP comparisons.',
 '2. Fix and test native methods in full 10–12-operation batches; keep original DB and React immutable.',
 '3. In isolated QA, validate writes, OTP, emails, images, and data contract equivalence.',
 '4. Migrate frontend legacy URL candidates to same-origin native Next.js and verify all screens.',
 '5. Disable legacy Express catch-all bridge only when zero required frontend calls depend on it, with rollback plan.',
 '','**Not a 516/516 behavioral parity claim.**','');
 writeFileSync(join(OUTDIR,'bulk203-master-cutover-audit.md'),md.join('\n'));
 console.log(`BULK203 MASTER CUTOVER: ${report.total_original} routes scanned; ${report.candidates} nonexcluded possible review candidates; ${report.excluded_review_only} excluded review-only.`);
 console.log(`Frontend legacy/remote candidate files: ${frontend.length}; backend source-marker files: ${backend.length}; BULK204+ batches: ${report.batches.length}.`);
 console.log('No HTTP or DB writes. Reports: migration/reports/bulk203-master-cutover-audit.{json,md}');
 if(report.batches.length){const b=report.batches[0];console.log(`NEXT ${b.id}: ${b.route_count} candidate method/paths`);
  for(const r of b.routes)console.log(`  ${r.method} ${r.path}`);}
 return doc;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{run();}catch(e){console.error('BULK203 audit failed safely: '+String(e?.message??e));process.exitCode=1;}
}
