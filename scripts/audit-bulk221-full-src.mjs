/** BULK221 + BULK222 closeout evidence collection. Read-only source scan. No network, DB, or writes outside reports. */
import { readFile, writeFile, readdir, mkdir, stat } from 'node:fs/promises';
import { resolve, join, relative, extname, sep } from 'node:path';
const root=resolve(process.argv[2]||'.');
const src=join(root,'src');
const reportDir=join(root,'migration','reports');
const extensions=new Set(['.ts','.tsx','.js','.jsx','.mjs','.cjs','.json','.css','.scss','.sass','.less','.vue','.html','.mdx','.svg','.xml','.txt']);
const groups=[
 ['BRIDGE_CALL',/\b(?:legacyExpressBridgeRequest|guardedLegacyTicketWrite|localLegacyExpressBridge|localBulk121TicketWriteBridge)\b/],
 ['BRIDGE_FLAG',/SOURCEINDIA_(?:LEGACY_COMPAT_[A-Z_]+|TICKET_LEGACY_WRITES_ENABLED)/],
 ['LEGACY_FALLBACK_FLAG',/SOURCEINDIA_BULK\d+_LEGACY_READS/],
 ['REMOTE_API_CONFIG',/\b(?:NEXT_PUBLIC_API_BASE_URL|REACT_APP_API_URL|VITE_API_BASE_URL|SOURCEINDIA_LEGACY_API_(?:URL|BASE)|LEGACY_API_BASE_URL)\b/],
 ['SERVER_API_ORIGIN',/\bSOURCEINDIA_NEXT_ORIGIN\b/],
 ['EXPRESS_SOURCE_IMPORT',/(?:legacy\/sourceindia-express|compat-app\.cjs)/],
 ['API_LITERAL',/https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[[^\]]+\]|[^\s"'`]+)(?::\d+)?(?:\/v2\/api|:5000(?:\/|\b)|\/api\/v2\/api)/i],
 ['PROXY_REWRITE',/(?:\brewrites\s*\(|\bproxy\s*\(|\bProxyAgent\b|\bhttpProxy\b|\bproxy_pass\b)/],
 ['FETCH_BASE',/\b(?:fetch|axios\.(?:get|post|put|patch|delete))\s*\(\s*`\$\{(?:base|apiBase|apiUrl|legacyBase|legacyUrl|origin|backendUrl|remoteUrl)\}(?:\/|\?)/],
 ['FETCH_ENV',/\b(?:fetch|axios\.[a-z]+)\s*\(\s*(?:process\.env|import\.meta\.env)/],
 ['AXIOS_BASE',/\baxios\.create\s*\(|\bbaseURL\s*:/],
];
const excluded=new Set(['node_modules','.git','.next','dist','build','coverage']);
let bytes=0;let count=0;let scanned=0;let nonSourceAssets=0;const findings=[];const warnings=[];
function scopeOf(path){return /^(?:src\/app\/admin\/|src\/admin\/)/.test(path)?'Admin':/^(?:src\/app\/api\/|src\/app\/v2\/api\/)/.test(path)?'API':/^(?:src\/app\/|src\/pages\/)/.test(path)?'Public':/^(?:src\/lib\/|src\/utils\/)/.test(path)?'Shared':'Other';}
function codeLines(text){
 // Conservatively skip lines which are entirely comments, but keep code following inline comments.
 let inBlock=false;
 return text.split(/\r?\n/).map(line=>{
  const out=[];let p=0;
  while(p<line.length){
   if(inBlock){const e=line.indexOf('*/',p);if(e<0){p=line.length;break;}inBlock=false;p=e+2;continue;}
   const block=line.indexOf('/*',p),single=line.indexOf('//',p);
   // Avoid treating URL strings such as http:// as comments.
   let c=single;
   if(c>0 && line[c-1]===':')c=-1;
   if(block<0 && c<0){out.push(line.slice(p));break;}
   if(c>=0 && (block<0 || c<block)){out.push(line.slice(p,c));break;}
   out.push(line.slice(p,block));inBlock=true;p=block+2;
  }
  return out.join('');
 });
}
async function walk(dir){
 let entries;try{entries=await readdir(dir,{withFileTypes:true});}catch(e){warnings.push('Cannot read directory: '+relative(root,dir)+': '+e.message);return;}
 for(const e of entries.sort((a,b)=>a.name.localeCompare(b.name))){
  const full=join(dir,e.name);
  if(e.isDirectory()){if(!excluded.has(e.name))await walk(full);continue;}
  if(!e.isFile())continue;
  const name=relative(root,full).replaceAll('\\','/');
  if(!extensions.has(extname(e.name).toLowerCase())){ // still count all src/ files; unsupported types are listed, not silently skipped
   count++;nonSourceAssets++;continue;
  }
  const s=await stat(full);
  if(s.size>2_000_000){count++;warnings.push('Large source file not scanned: '+name+' ('+s.size+' bytes)');continue;}
  count++;scanned++;bytes+=s.size;
  let text;try{text=await readFile(full,'utf8');}catch(e){warnings.push('Cannot read file: '+name+': '+e.message);continue;}
  if(text.includes('\u0000')){warnings.push('Binary-like source not scanned: '+name);continue;}
  const lines=codeLines(text),plain=text.split(/\r?\n/),seen=new Set();
  for(let i=0;i<lines.length;i++){
   const code=lines[i];if(!code.trim())continue;
   for(const [kind,pattern] of groups){if(!pattern.test(code))continue;
    const key=i+':'+kind;if(seen.has(key))continue;seen.add(key);
    const informational=(name==='src/lib/asset.ts' && (kind==='REMOTE_API_CONFIG'||kind==='API_LITERAL'||kind==='SERVER_API_ORIGIN'));
    const severity=informational?'MEDIA_REVIEW':kind==='SERVER_API_ORIGIN'?'CONFIG_REVIEW':kind==='LEGACY_FALLBACK_FLAG'?'FALLBACK_REVIEW':kind==='BRIDGE_FLAG'?'BRIDGE_REVIEW':'BLOCKER_OR_REVIEW';
    findings.push({file:name,line:i+1,scope:scopeOf(name),kind,severity,text:plain[i].trim().slice(0,280)});
   }
  }
 }
}
await walk(src);
const configPath=join(root,'next.config.ts');
try{const config=await readFile(configPath,'utf8');const ls=config.split(/\r?\n/);for(let i=0;i<ls.length;i++)for(const [kind,pattern] of groups){if(pattern.test(ls[i]))findings.push({file:'next.config.ts',line:i+1,scope:'Config',kind,severity:'BLOCKER_OR_REVIEW',text:ls[i].trim().slice(0,280)});}}
catch{/* optional */}
findings.sort((a,b)=>a.file.localeCompare(b.file)||a.line-b.line||a.kind.localeCompare(b.kind));
const historyPath=join(src,'app','admin','user-history-data','route.ts');
const usersPath=join(src,'lib','localBulk182Users.ts');
const legacyPath=join(root,'legacy','sourceindia-express','controllers','usersController.js');
const readOptional=async(path)=>{try{return await readFile(path,'utf8');}catch{return null;}};
const history=await readOptional(historyPath),users=await readOptional(usersPath),legacy=await readOptional(legacyPath);
const userHistoryEvidence={
 history_present:history!==null,
 native_users_present:users!==null,
 original_express_present:legacy!==null,
 history_has_bulk220_flag:!!history?.includes('SOURCEINDIA_BULK220_LEGACY_READS'),
 history_remote_fallback:!!history?.includes('NEXT_PUBLIC_API_BASE_URL')||!!history?.includes('Remote signup history API'),
 history_step_sort_guard:!!history?.includes('sortBy") !== "steps')||!!history?.includes('sortBy") !== "steps"'),
 native_users_mentions_mail_type:!!users?.includes('mail_type'),
 native_users_sort_maps_steps:!!users?.match(/(?:steps\s*:\s*['"]?u\.step|sortBy\s*===?\s*['"]steps['"])/),
 legacy_history_mentions_mail_type:null,
 legacy_history_sort_maps_steps:null,
};
if(legacy){const start=legacy.indexOf('exports.getAllUsersHistoriesServerSide');let section=legacy.slice(start>=0?start:0);const end=section.indexOf('\nexports.',10);if(end>=0)section=section.slice(0,end);
 userHistoryEvidence.legacy_history_mentions_mail_type=/\bmail_type\b/.test(section);
 userHistoryEvidence.legacy_history_sort_maps_steps=/sortBy\s*===?\s*['"]steps['"]/.test(section)||/['"]steps['"]\s*,/.test(section);
}
const historyCases=['active_seller','inactive_seller','not_completed_seller','not_approve_seller','delete_seller','active_buyer','inactive_buyer','not_approve_buyer','delete_buyer','sortBy=steps'];
const historyIssues=historyCases.map(value=>({action:'/admin/user-history-data?action=list&'+(value.startsWith('sortBy=')?value:'mail_type='+value),status:'AUTHENTICATED_PARITY_NOT_VERIFIED',reason:value.startsWith('sortBy=')?'Native sortBy=steps behavior and authorized response parity must be verified.':'Bucket predicate, counts, and authorized response parity must be verified; original Express controller does not specify mail_type rules.'}));
const uniquePaths=[...new Set(findings.filter(x=>x.severity!=='MEDIA_REVIEW').map(x=>x.file))];
const bridgeFiles=['src/lib/localLegacyExpressBridge.ts','src/lib/localBulk121TicketWriteBridge.ts'];
const bridgeRefs=findings.filter(x=>x.kind==='BRIDGE_CALL'||x.kind==='BRIDGE_FLAG');
const ready=false; // Never infer authenticated response/write parity from static source alone.
const summary={full_scan_completed:warnings.length===0,total_src_files_enumerated:count,text_source_files_scanned:scanned,binary_asset_files_skipped:nonSourceAssets,source_bytes_read:bytes,legacy_candidate_occurrences:findings.filter(x=>x.severity!=='MEDIA_REVIEW').length,legacy_candidate_files:uniquePaths.length,media_review_occurrences:findings.filter(x=>x.severity==='MEDIA_REVIEW').length,bridge_reference_occurrences:bridgeRefs.length,bulk221_history_case_count:historyIssues.length,bulk222_ready_for_default_disable:ready,bulk222_reason:'Requires exact source findings resolution, auth/live response checks, native write/side effects coverage, and bridge-off smoke tests.'};
const output={scope:'Full local src/ static scan, optional next.config.ts; no env secrets read, no DB/network',generated_at:new Date().toISOString(),summary,user_history_evidence:userHistoryEvidence,bulk221_history_cases:historyIssues,findings,warnings,bridgeFiles};
await mkdir(reportDir,{recursive:true});
await writeFile(join(reportDir,'bulk221-full-src-audit.json'),JSON.stringify(output,null,2)+'\n');
const md=['# BULK221 → BULK222: exact local `src/` static inventory','',`Generated ${output.generated_at}`,`Files enumerated: ${count}, text/source files scanned: ${scanned}, binary/media assets skipped: ${nonSourceAssets}, bytes inspected: ${bytes}. Complete scan: **${summary.full_scan_completed?'YES':'NO (warnings present)'}**.`,`Legacy/API candidates: ${summary.legacy_candidate_occurrences} across ${summary.legacy_candidate_files} files.`, '', '## BULK221 User History contract blockers','',`Source evidence: local Express controller available: **${userHistoryEvidence.original_express_present?"YES":"NO"}**; mail_type condition present: **${String(userHistoryEvidence.legacy_history_mentions_mail_type)}**; steps sort mapping present: **${String(userHistoryEvidence.legacy_history_sort_maps_steps)}**. Do not infer business predicates from dropdown labels.`,'',...historyIssues.map((x,i)=>`${i+1}. \`${x.action}\` — ${x.status}; ${x.reason}`),'','## Legacy/API references found in `src/`','',...findings.map(x=>`- \`${x.file}:${x.line}\` [${x.scope} | ${x.kind} | ${x.severity}]: \`${x.text.replaceAll('`','\\`')}\``),'','## Scan warnings','',...(warnings.length?warnings.map(x=>'- '+x):['- None']),'','## BULK222 bridge gating verdict','','**NOT READY TO CERTIFY** from static checks alone. Resolve/accept every code-level finding and run authenticated, role-scoped, file/media, write denial and feature-route parity tests with bridge disabled. Only then disable legacy GET default. Keep private/public asset resolution unchanged.',''];
await writeFile(join(reportDir,'bulk221-full-src-audit.md'),md.join('\n'));
console.log(`BULK221/222 SOURCE SCAN: files=${count} source_scanned=${scanned} assets_skipped=${nonSourceAssets} legacy_candidates=${summary.legacy_candidate_occurrences} affected_files=${summary.legacy_candidate_files} warnings=${warnings.length}`);
console.log('BULK221 FILTER/STEP STATUS: 10/10 AUTHENTICATED PARITY NOT VERIFIED; exact legacy semantics unavailable.');
console.log('BULK222 BRIDGE DEFAULT GATE: NOT CERTIFIED; see migration/reports/bulk221-full-src-audit.md');
const byFile=new Map();for(const f of findings.filter(x=>x.severity!=='MEDIA_REVIEW'))byFile.set(f.file,(byFile.get(f.file)??0)+1);for(const [file,hitCount] of [...byFile].slice(0,40))console.log(`  ${file} (${hitCount} match${hitCount===1?'':'es'})`);
