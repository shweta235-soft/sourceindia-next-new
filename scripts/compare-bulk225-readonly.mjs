/** BULK225 static closeout inventory: findings are candidates, not proof of calls. */
import {existsSync,readdirSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,relative,dirname} from 'node:path';
const root=process.cwd();const src=join(root,'src');
const includes=(p,terms)=>terms.some(x=>p.includes(x));
const files=[];
function walk(dir){for(const e of readdirSync(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())walk(p);else if(e.isFile()&&/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(e.name))files.push(p);}}
walk(src);
const issues=[];const nativeRoutes=[];const legacyRefs=[];let textBytes=0;
for(const full of files){const rel=relative(root,full).replaceAll('\\','/');const txt=readFileSync(full,'utf8');textBytes+=Buffer.byteLength(txt);const lines=txt.split(/\r?\n/);
 if(/src\/app\/v2\/api\//.test(rel)&&rel.endsWith('/route.ts')&&!rel.includes('[...legacy]'))nativeRoutes.push(rel);
 lines.forEach((line,i)=>{
  let kind='';
  if(/NEXT_PUBLIC_API_BASE_URL|SOURCEINDIA_LEGACY_COMPAT|legacyExpressBridgeRequest|guardedLegacyTicketWrite|compat-app\.cjs|SOURCEINDIA_LEGACY_BRIDGE_ENABLED/.test(line))kind='legacy/config/bridge';
  else if(/(http:\/\/|https:\/\/)(localhost|127\.0\.0\.1)(:5000|:4000)/.test(line))kind='possible-legacy-url';
  else if(/SOURCEINDIA_BULK\d+_LEGACY_READS/.test(line))kind='old-rollback-flag';
  if(kind){const item={file:rel,line:i+1,kind,snippet:line.trim().slice(0,220)};issues.push(item);if(!/\.test\.|\.spec\./.test(rel))legacyRefs.push(item);}
 });
}
const summary={generated:new Date().toISOString(),scannedFiles:files.length,bytesInspected:textBytes,registeredExplicitV2RouteFiles:nativeRoutes.length,legacyOrConfigCandidates:issues.length,nonTestCandidates:legacyRefs.length,completeStaticScan:true,certified100PercentNative:false,authenticatedParityVerified:false,bridgeDefaultDenyRequired:true};
const outJson='migration/reports/bulk225-full-src-closeout.json';const outMd='migration/reports/bulk225-full-src-closeout.md';mkdirSync(dirname(outJson),{recursive:true});
writeFileSync(outJson,JSON.stringify({summary,issues,nativeRoutes},null,2)+'\n');
const markdown=['# BULK225 source closeout audit','',
 '## Static inventory',
 '- Files scanned: '+summary.scannedFiles,
 '- Native explicit v2 API route files: '+summary.registeredExplicitV2RouteFiles,
 '- Legacy/config/rollback candidate lines: '+summary.legacyOrConfigCandidates,
 '- Complete source scan: YES',
 '- Certified 100% native: **NO — authenticated route coverage, writes, media and role parity are not verified**',
 '', '## Candidate references (inspect in context; comments/flags/test strings are not active network calls)',
 ...issues.map(r=>'- '+r.file+':'+r.line+' ['+r.kind+'] '+r.snippet),
 '', '## Required user-run acceptance checks',
 '- Stop all Express processes (including port 5000); do not set SOURCEINDIA_LEGACY_BRIDGE_ENABLED.',
 '- Run contract tests, production build and bridge-off HTTP probes.',
 '- Verify signed Admin, Buyer and Seller grid/detail/export/filter/navigation with representative data.',
 '- Verify public browse, enquiry, reviews, contact, settings, ticket tracking and media.',
 '- Verify authorized QA writes, emails and uploads only against approved isolated QA DB/storage.',
 '- Any missing handler 404/503 and any crash with Express off are blockers; do not certify migration.',
 ];writeFileSync(outMd,markdown.join('\n')+'\n');
console.log('BULK225 SRC SCAN: FILES='+summary.scannedFiles+' EXPLICIT_NATIVE_V2_ROUTES='+summary.registeredExplicitV2RouteFiles+' CANDIDATES='+summary.legacyOrConfigCandidates+' FULL_NATIVE_CERTIFIED=NO');
console.log('Reports: '+outJson+' / '+outMd);
