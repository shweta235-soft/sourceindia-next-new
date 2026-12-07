/** BULK231: classify archived BULK225 source candidates against the CURRENT local src tree.
 * Read-only to src; creates only migration/reports/bulk231-* report files.
 * No database/network use; classification is static evidence, never functional parity.
 */
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync} from 'node:fs';
import {join,dirname,relative} from 'node:path';
const root=process.cwd();
const archived='migration/reports/bulk225-full-src-closeout.json';
const reportJson='migration/reports/bulk231-closeout-classification.json';
const reportMd='migration/reports/bulk231-closeout-classification.md';
export const CATEGORIES=Object.freeze({
  ROLLBACK:'ROLLBACK_BRANCH_REVIEW', BRIDGE:'GATED_BRIDGE_REFERENCE', BRIDGE_FAIL:'BRIDGE_GUARD_BLOCKER',
  MEDIA:'MEDIA_CONFIG_REVIEW', TEST:'TEST_ONLY_REFERENCE', RESOLVED:'RESOLVED_FROM_SNAPSHOT',
  REMOTE:'REMOTE_BASE_REVIEW', DIRECT:'DIRECT_BRIDGE_USE_BLOCKER', OTHER:'MANUAL_REVIEW'
});
const bridgeFiles=new Set(['src/app/v2/api/[...legacy]/route.ts','src/lib/localLegacyExpressBridge.ts','src/lib/localBulk121TicketWriteBridge.ts']);
function read(rel){return readFileSync(join(root,rel),'utf8')}
export function classifyIssue(issue,source){
 const path=String(issue.file||'');
 if(source===null)return {category:CATEGORIES.OTHER,reason:'Original source file missing; inspect deletion/renaming',currentLine:null};
 const lines=source.split(/\r?\n/);
 const snippet=String(issue.snippet||'').trim();
 const env=(snippet.match(/SOURCEINDIA_BULK\d+_LEGACY_READS/)||[])[0]||null;
 let lineIndex=lines.findIndex(x=>x.trim()===snippet);
 if(lineIndex<0 && env){const options=lines.map((x,i)=>x.includes(env)?i:-1).filter(i=>i>=0); if(options.length)lineIndex=options.reduce((p,c)=>Math.abs(c-(issue.line-1))<Math.abs(p-(issue.line-1))?c:p,options[0])}
 if(lineIndex<0&&bridgeFiles.has(path)){const key=snippet.includes('SOURCEINDIA_')?(snippet.match(/SOURCEINDIA_[A-Z_]+/)||[])[0]:null; if(key)lineIndex=lines.findIndex(x=>x.includes(key))}
 const currentLine=lineIndex<0?null:lineIndex+1;
 if(path.endsWith('.test.mjs')||path.endsWith('.spec.ts')||path.endsWith('.test.ts'))return {category:CATEGORIES.TEST,reason:'Test example URL; not an executable runtime endpoint',currentLine};
 if(path==='src/lib/asset.ts')return {category:CATEGORIES.MEDIA,reason:'Remote asset base may still be intentional for historical media; verify URLs and deployment',currentLine};
 if(bridgeFiles.has(path)){
  const master=source.includes('SOURCEINDIA_LEGACY_BRIDGE_ENABLED');
  const gate=path.includes('[...legacy]')?source.includes('defaultDeny')&&source.includes('status: 404'):
    path.includes('TicketWriteBridge')?source.includes('SOURCEINDIA_TICKET_LEGACY_WRITES_ENABLED')&&source.includes('SOURCEINDIA_LEGACY_COMPAT_WRITES'):
    source.includes('legacyExpressBridgeRequest')&&source.includes('internalServerUrl');
  return {category:master&&gate?CATEGORIES.BRIDGE:CATEGORIES.BRIDGE_FAIL,reason:master&&gate?'Explicit opt-in guard present; verify flag remains OFF in runtime':'Missing expected master/independent guard',currentLine};
 }
 if(env){
  if(!source.includes(env))return {category:CATEGORIES.RESOLVED,reason:`${env} no longer present in current file`,currentLine:null};
  return {category:CATEGORIES.ROLLBACK,reason:`${env} still present; inspect action routing and runtime behavior (does not prove remote fetch)`,currentLine};
 }
 if(snippet&&!source.includes(snippet))return {category:CATEGORIES.RESOLVED,reason:'Archived exact expression no longer present',currentLine:null};
 return {category:CATEGORIES.OTHER,reason:'Unclassified source reference needs human review',currentLine};
}
export function routeInventory(rootDir=root){
 const required={
  categories:'src/app/v2/api/categories/category-item/route.ts',
  companies:'src/app/v2/api/products/companies/route.ts',
  catchAll:'src/app/v2/api/[...legacy]/route.ts'
 };
 return Object.entries(required).map(([name,rel])=>{
  const file=join(rootDir,rel);const content=existsSync(file)?readFileSync(file,'utf8'):null;
  const method=name==='catchAll'?'GET':'GET';
  const hasMethod=content!==null && (new RegExp(`(?:export\\s+(?:async\\s+)?function\\s+${method}\\b|export\\s+(?:const|\\{)[^\\n]*\\b${method}\\b|\\b${method}\\s*:)`)).test(content);
  return {name,file:rel,exists:content!==null,hasGET:hasMethod};
 });
}
function walkSource(dir,arr){for(const e of readdirSync(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())walkSource(p,arr);else if(e.isFile()&&/\.(?:ts|tsx|mjs|js|jsx|cjs)$/.test(e.name))arr.push(p)}}
export function scanNewDependencies(rootDir=root){
 const result=[]; const src=join(rootDir,'src'); if(!existsSync(src))return [{file:'src',line:0,category:'SOURCE_TREE_MISSING',snippet:''}];
 const arr=[];walkSource(src,arr);
 for(const p of arr){const rel=relative(rootDir,p).replaceAll('\\','/');if(/\.(?:test|spec)\./.test(rel))continue;
  const rows=readFileSync(p,'utf8').split(/\r?\n/);
  for(let i=0;i<rows.length;i++){const s=rows[i],snip=s.trim();if(!snip||snip.startsWith('//')||snip.startsWith('*'))continue;
   if(/NEXT_PUBLIC_API_BASE_URL|SOURCEINDIA_EXPRESS_|SOURCEINDIA_LEGACY_API_BASE_URL/.test(s)&&rel!=='src/lib/asset.ts')result.push({file:rel,line:i+1,category:CATEGORIES.REMOTE,snippet:snip.slice(0,200)});
   if(/legacyExpressBridgeRequest\s*\(/.test(s)&&!bridgeFiles.has(rel))result.push({file:rel,line:i+1,category:CATEGORIES.DIRECT,snippet:snip.slice(0,200)});
  }
 }
 return result;
}
function report(){
 if(!existsSync(join(root,archived)))throw Error(`BULK231 SAFE STOP: required ${archived} missing; rerun BULK225 audit. No guessed candidate counts.`);
 const old=JSON.parse(read(archived));
 if(!Array.isArray(old.issues)||!old.issues.every(i=>i.file&&Number.isInteger(i.line)&&i.kind))throw Error('BULK231 SAFE STOP: malformed BULK225 candidate report');
 const issues=old.issues.map((i,index)=>{
  const file=join(root,i.file),source=existsSync(file)?read(i.file):null;
  return {index:index+1,archivedFile:i.file,archivedLine:i.line,archivedKind:i.kind,archivedSnippet:i.snippet,
   ...classifyIssue(i,source)};
 });
 const counts=Object.fromEntries([...new Set(issues.map(i=>i.category))].sort().map(name=>[name,issues.filter(i=>i.category===name).length]));
 const newRefs=scanNewDependencies(); const routes=routeInventory();
 const apiBase=existsSync(join(root,'src/lib/api.ts'))?read('src/lib/api.ts'):'';
 const apiOriginOk=apiBase.includes('SOURCEINDIA_NEXT_ORIGIN')&&!apiBase.includes('legacyServerBase');
 const completeness=issues.length===Number(old.summary?.legacyOrConfigCandidates)&&routes.every(r=>r.exists&&r.hasGET);
 const blockers=issues.filter(i=>i.category===CATEGORIES.BRIDGE_FAIL||i.category===CATEGORIES.OTHER)
  .map(i=>({file:i.archivedFile,line:i.currentLine??i.archivedLine,reason:i.reason}));
 for(const n of newRefs)blockers.push({file:n.file,line:n.line,reason:n.category});
 if(!apiOriginOk)blockers.push({file:'src/lib/api.ts',line:null,reason:'Explicit native server origin contract absent/legacy fallback still present'});
 for(const r of routes)if(!r.exists||!r.hasGET)blockers.push({file:r.file,line:null,reason:'Required explicit native route GET missing'});
 const summary={generated:new Date().toISOString(),archivedCandidateCount:issues.length,archivedExpectedCount:old.summary?.legacyOrConfigCandidates??null,
  categories:counts,newPotentialDependencies:newRefs.length,staticBlockers:blockers.length,requiredNativeRoutes:routes,
  completeReconciliation:completeness,sourceChanged:false,liveRuntimeVerified:false,authenticatedParityVerified:false,
  browserAcceptanceVerified:false,qaWritesVerified:false,fullNativeCertified:false};
 const out={summary,issues,newPotentialDependencies:newRefs,blockers};
 mkdirSync(dirname(join(root,reportJson)),{recursive:true});
 writeFileSync(join(root,reportJson),JSON.stringify(out,null,2)+'\n');
 const md=['# BULK231 — archived BULK225 candidates vs current src/','',
  '> Static classification only. `GATED_BRIDGE_REFERENCE` does not mean safe runtime, and `ROLLBACK_BRANCH_REVIEW` does not mean remote Express is being called.','',
  '## Summary',
  `- Archived candidate lines: **${issues.length}** (snapshot expected: ${summary.archivedExpectedCount})`,
  `- New remote/direct bridge scan findings: **${newRefs.length}**`,
  `- Static high-priority blockers: **${blockers.length}**`,
  `- Complete route inventory match: **${completeness?'YES':'NO'}**`,
  '- Authenticated/live browser/QA write parity: **NOT VERIFIED**',
  '- 100% native certified: **NO**','',
  '## Candidate categories',
  '| Category | Count |','|---|---:|',...Object.entries(counts).map(([k,n])=>`| ${k} | ${n} |`),'',
  '## Exact candidate reconciliation',
  ...issues.map(i=>`- [${i.category}] \`${i.archivedFile}:${i.currentLine??i.archivedLine}\` (archived line ${i.archivedLine}) — ${i.reason}`),'',
  '## New source-scan findings',...(newRefs.length?newRefs.map(i=>`- [${i.category}] \`${i.file}:${i.line}\` ${i.snippet}`):['- None matched the targeted remote/bridge patterns (not a proof of complete runtime coverage).']),'',
  '## Static blockers',...(blockers.length?blockers.map(i=>`- \`${i.file}:${i.line??'?'}\` ${i.reason}`):['- No definitive static blocker detected by these patterns. Runtime acceptance still mandatory.']),'',
  '## Required exact live routes (safe GET only)',
  '- `GET /v2/api/categories/category-item?is_delete=0&status=1&is_home=0&limit=50` — expect 200 JSON category array',
  '- `GET /v2/api/products/companies?status=1&is_seller=1` — expect 200 companies/total JSON',
  '- `GET /v2/api/products/companies?status=1&is_seller=0` — expect 200 companies/total JSON',
  '- `GET /v2/api/products/companies?status=1&is_trading=1` — expect 200 companies/total JSON',
  '- `GET /v2/api/__bulk225_unregistered_safe_probe__` — expect 404 with disabled bridge marker','',
  '## Acceptance still required',
  '- Run BULK230 real browser acceptance and inspect rendered categories, company lists, buyer/trading filters.',
  '- Verify authenticated buyer/seller/Admin reads, exports, counts and role permissions.',
  '- Test authorized writes and uploads only against approved isolated QA DB/storage.',
  '- Verify `src/lib/asset.ts` media resolution without relying on a running Express server.',
  '- Keep `SOURCEINDIA_LEGACY_BRIDGE_ENABLED` unset/disabled throughout acceptance.',
 ];writeFileSync(join(root,reportMd),md.join('\n')+'\n');
 console.log(`BULK231 STATIC CLASSIFICATION: CANDIDATES=${issues.length} BLOCKERS=${blockers.length} NEW_REFS=${newRefs.length} FULL_NATIVE_CERTIFIED=NO`);
 for(const [name,n] of Object.entries(counts))console.log(`  ${name}=${n}`);
 console.log(`Reports: ${reportJson} / ${reportMd}`);
 return out;
}
if(process.argv[1]&&process.argv[1].replaceAll('\\','/').endsWith('/bulk231-classify.mjs')){
 try{report()}catch(e){console.error(e?.message||String(e));process.exitCode=1}
}
