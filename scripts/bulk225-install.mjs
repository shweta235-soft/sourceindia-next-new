/** BULK225: default-deny legacy compatibility in all entry points. No DB or React edits. */
import {existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, rmSync} from 'node:fs';
import {dirname, join, relative} from 'node:path';
import {spawnSync} from 'node:child_process';
const root = process.cwd();
const files = {
  catchAll: 'src/app/v2/api/[...legacy]/route.ts',
  bridge: 'src/lib/localLegacyExpressBridge.ts',
  tickets: 'src/lib/localBulk121TicketWriteBridge.ts',
  tests: 'scripts/bulk225-contract.test.mjs',
  http: 'scripts/check-bulk225-http.mjs',
  compare: 'scripts/compare-bulk225-readonly.mjs',
  reportJson: 'migration/reports/bulk225-bridge-gate.json',
  reportMd: 'migration/reports/bulk225-bridge-gate.md',
};
const fatal = (ok, msg) => { if (!ok) throw new Error('BULK225 SAFE STOP: ' + msg); };
const full = rel => join(root, rel);
fatal(existsSync(full('package.json')), 'Run from Next.js project root');
for (const [key, rel] of Object.entries(files)) if (['catchAll','bridge','tickets'].includes(key)) fatal(existsSync(full(rel)), `Missing ${rel}`);
const source = rel => readFileSync(full(rel),'utf8');
const originals = new Map();
const staged = new Map();
function stage(rel, text) {
 const old = existsSync(full(rel)) ? source(rel) : null;
 if (old === text) return;
 originals.set(rel, old);
 staged.set(rel,text);
}
function nl(s){return s.includes('\r\n')?'\r\n':'\n';}
function once(s,re,replace,desc){const found=[...s.matchAll(new RegExp(re.source,re.flags.includes('g')?re.flags:re.flags+'g'))];fatal(found.length===1, `${desc}: expected 1 anchor, got ${found.length}`);return s.replace(re,replace);}
const marker = 'BULK225_LEGACY_DEFAULT_DENY';
const count = {nativeRoutes:0, otherBridgeReferences:[], remoteReferences:[], flags:[], routes:[], changed:[]};

// Guard catch-all before any handler starts. Preserve original 7 export methods.
{
 const rel=files.catchAll; let s=source(rel);
 fatal(/legacyExpressBridgeRequest/.test(s), 'legacy catch-all changed unexpectedly');
 if(!s.includes(marker)){
  const found=[...s.matchAll(/export\s+const\s+(GET|HEAD|OPTIONS|POST|PUT|PATCH|DELETE)\s*=\s*legacyExpressBridgeRequest\s*;/g)];
  const methods=found.map(x=>x[1]);
  const expected=['GET','HEAD','OPTIONS','POST','PUT','PATCH','DELETE'];
  fatal(found.length===7 && expected.every(m=>methods.filter(x=>x===m).length===1),'Catch-all must export all 7 legacy methods exactly once');
  const eol=nl(s);
  const snippet=[
   `/* ${marker}: this route is disabled by default, even in development. */`,
   `const defaultDeny = (request: Request): Response | Promise<Response> => {`,
   `  if (process.env.SOURCEINDIA_LEGACY_BRIDGE_ENABLED !== '1') {`,
   `    return Response.json({ success: false, message: 'Legacy compatibility is disabled by default.' }, {`,
   `      status: 404, headers: { 'Cache-Control': 'no-store', 'X-SourceIndia-Legacy-Bridge': 'disabled' },`,
   `    });`,
   `  }`,
   `  return legacyExpressBridgeRequest(request);`,
   `};`,
  ].join(eol)+eol;
  s=once(s,/export\s+const\s+runtime\s*=\s*['"]nodejs['"]\s*;/,x=>snippet+x,'Catch-all runtime entry');
  s=s.replace(/export\s+const\s+(GET|HEAD|OPTIONS|POST|PUT|PATCH|DELETE)\s*=\s*legacyExpressBridgeRequest\s*;/g,(_x,method)=>`export const ${method} = defaultDeny;`);
 }
 fatal(s.includes(marker)&&['GET','HEAD','OPTIONS','POST','PUT','PATCH','DELETE'].every(m=>new RegExp(`export\\s+const\\s+${m}\\s*=\\s*defaultDeny`).test(s)),'Catch-all default-deny incomplete');
 stage(rel,s);
}
// Guard the underlying bridge too: no bypass through direct imports.
{
 const rel=files.bridge; let s=source(rel);
 fatal(s.includes('internalServerUrl')&&s.includes('SOURCEINDIA_LEGACY_COMPAT_WRITES')&&s.includes('SOURCEINDIA_LEGACY_COMPAT_PRODUCTION')&&s.includes('SOURCEINDIA_LEGACY_COMPAT_SIDE_EFFECTFUL_GET'),'Existing bridge safety guards must remain present');
 if(!s.includes(marker)){
  const eol=nl(s);
  s=once(s,/export\s+async\s+function\s+legacyExpressBridgeRequest\s*\(\s*request\s*:\s*Request\s*\)\s*:\s*Promise<Response>\s*\{/,match=>match+eol+
   `  // ${marker}: block *all* direct callers unless explicitly opted in.${eol}`+
   `  if (process.env.SOURCEINDIA_LEGACY_BRIDGE_ENABLED !== '1')${eol}`+
   `    return safeJson('Legacy compatibility is disabled by default.', 404);`, 'Underlying bridge entry');
 }
 const fnStart=s.indexOf('export async function legacyExpressBridgeRequest');
 const guard=s.indexOf('SOURCEINDIA_LEGACY_BRIDGE_ENABLED',fnStart);
 const spawn=s.indexOf('internalServerUrl()',fnStart);
 fatal(fnStart>=0&&guard>fnStart&&spawn>guard,'Bridge gating must precede starting legacy server');
 stage(rel,s);
}
// Keep independent ticket QA/prod/write gates; add the master opt-in.
{
 const rel=files.tickets; let s=source(rel);
 fatal(s.includes('SOURCEINDIA_TICKET_LEGACY_WRITES_ENABLED')&&s.includes('SOURCEINDIA_LEGACY_COMPAT_WRITES')&&s.includes('NODE_ENV'),'Existing ticket QA write guards missing');
 if(!s.includes(marker)){
  const eol=nl(s);
  s=once(s,/if\s*\(\s*process\.env\.NODE_ENV\s*===\s*['"]production['"]\s*\)/,match=>
   `// ${marker}: ticket writes remain unavailable unless master opt-in is explicit.${eol}`+
   ` if(process.env.SOURCEINDIA_LEGACY_BRIDGE_ENABLED!=='1')return noStore('Legacy compatibility is disabled by default.',403);${eol} `+match, 'Ticket production guard');
 }
 const master=s.indexOf('SOURCEINDIA_LEGACY_BRIDGE_ENABLED');
 const forward=s.indexOf('return legacyExpressBridgeRequest(request)');
 fatal(master>0&&forward>master&&s.includes(marker),'Ticket legacy forwarding must be master-gated');
 stage(rel,s);
}

// Stage source auditing, tests and run instructions; audit is explicitly NOT full runtime parity.
const testSrc = String.raw`import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read = p => readFileSync(p,'utf8');
const catchAll=read('src/app/v2/api/[...legacy]/route.ts');
const bridge=read('src/lib/localLegacyExpressBridge.ts');
const ticket=read('src/lib/localBulk121TicketWriteBridge.ts');
test('all 7 catch-all verbs run defaultDeny, not direct Express',()=>{
 for(const verb of ['GET','HEAD','OPTIONS','POST','PUT','PATCH','DELETE']) assert.match(catchAll,new RegExp('export\\s+const\\s+'+verb+'\\s*=\\s*defaultDeny'));
 assert.match(catchAll,/SOURCEINDIA_LEGACY_BRIDGE_ENABLED\s*!==\s*'1'/);
 assert.match(catchAll,/X-SourceIndia-Legacy-Bridge/);
});
test('catch-all returns 404 before delegating without explicit opt-in',()=>{
 const f=catchAll.indexOf('const defaultDeny');const gate=catchAll.indexOf('SOURCEINDIA_LEGACY_BRIDGE_ENABLED',f);const deny=catchAll.indexOf('status: 404',gate);const forward=catchAll.indexOf('return legacyExpressBridgeRequest(request)',gate);
 assert.ok(f>=0&&gate>f&&deny>gate&&forward>deny);
});
test('underlying bridge direct imports are also disabled by default',()=>{
 const f=bridge.indexOf('export async function legacyExpressBridgeRequest');const gate=bridge.indexOf('SOURCEINDIA_LEGACY_BRIDGE_ENABLED',f);const serve=bridge.indexOf('await internalServerUrl()',f);
 assert.ok(f>=0&&gate>f&&serve>gate);
 assert.match(bridge,/safeJson\('Legacy compatibility is disabled by default\.', 404\)/);
});
test('legacy production/read/write/side-effect guards remain independent',()=>{
 for(const name of ['SOURCEINDIA_LEGACY_COMPAT_PRODUCTION','SOURCEINDIA_LEGACY_COMPAT_WRITES','SOURCEINDIA_LEGACY_COMPAT_SIDE_EFFECTFUL_GET'])assert.ok(bridge.includes(name));
 assert.ok(bridge.includes('isKnownSideEffectfulGet'));
});
test('ticket writes preserve isolated QA + production deny and master opt-in',()=>{
 for(const name of ['SOURCEINDIA_LEGACY_BRIDGE_ENABLED','SOURCEINDIA_TICKET_LEGACY_WRITES_ENABLED','SOURCEINDIA_LEGACY_COMPAT_WRITES'])assert.ok(ticket.includes(name));
 assert.match(ticket,/NODE_ENV\s*===\s*['"]production['"]/);
 const gate=ticket.indexOf('SOURCEINDIA_LEGACY_BRIDGE_ENABLED');const forward=ticket.indexOf('return legacyExpressBridgeRequest(request)');assert.ok(gate>=0&&forward>gate);
});
test('native BULK222/BULK224 routes remain present, unmodified by gate',()=>{
 for(const file of ['src/app/api/account/session/route.ts','src/app/admin/user-history-data/route.ts'])assert.ok(existsSync(file));
});
test('no extra script unconditionally enables legacy',()=>{
 for(const code of [catchAll,bridge,ticket])assert.ok(!/process\.env\.SOURCEINDIA_LEGACY_BRIDGE_ENABLED\s*=\s*['"]1/.test(code));
});
`;
const httpSrc = String.raw`/** BULK225 safe bridge-off probe, no real API methods or authorized writes. */
const base=(process.env.BULK225_NEXT_URL||'http://127.0.0.1:3000').replace(/\/+$/,'');
const target=base+'/v2/api/__bulk225_unregistered_safe_probe__';
const verbs=['GET','HEAD','OPTIONS','POST','PUT','PATCH','DELETE'];
let passed=0,failed=0;
for(const method of verbs){
 try{
  const response=await fetch(target,{method,redirect:'manual',signal:AbortSignal.timeout(12000)});
  const guarded=response.status===404 && response.headers.get('x-sourceindia-legacy-bridge')==='disabled';
  if(!guarded)throw Error('expected 404 and disabled marker, got '+response.status+' header='+response.headers.get('x-sourceindia-legacy-bridge'));
  console.log('PASS '+method+' unregistered legacy catch-all: 404 disabled');passed++;
 }catch(error){console.error('FAIL '+method+': '+(error?.message||String(error)));failed++;}
}
console.log('BULK225 BRIDGE-OFF HTTP: PASS='+passed+' FAIL='+failed+' TOTAL='+verbs.length+'; unmatched route only, no authorized writes');
if(failed)process.exitCode=1;
`;
const compareSrc = String.raw`/** BULK225 static closeout inventory: findings are candidates, not proof of calls. */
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
`;
stage(files.tests,testSrc);
stage(files.http,httpSrc);
stage(files.compare,compareSrc);

const changed=[...staged.keys()];
const reportPaths=[files.reportJson,files.reportMd,'migration/reports/bulk225-full-src-closeout.json','migration/reports/bulk225-full-src-closeout.md'];
const reportOriginals=new Map(reportPaths.map(rel=>[rel,existsSync(full(rel))?readFileSync(full(rel)):null]));
let applied=false;
try {
 for(const [rel,contents] of staged){mkdirSync(dirname(full(rel)),{recursive:true});writeFileSync(full(rel),contents,'utf8');}
 applied=true;
 const result=spawnSync(process.execPath,['--test',files.tests],{cwd:root,encoding:'utf8',stdio:'inherit'});
 fatal(result.status===0,'contract tests failed; changes rolled back');
 const inventory=spawnSync(process.execPath,[files.compare],{cwd:root,encoding:'utf8',stdio:'inherit'});
 fatal(inventory.status===0,'source inventory failed; changes rolled back');
 const report={batch:'BULK225',time:new Date().toISOString(),mode:'legacy default-deny with explicit QA opt-in',changedFiles:changed,bridgeFlag:'SOURCEINDIA_LEGACY_BRIDGE_ENABLED=1',safeHttpProbe:'7 methods against unregistered /v2/api/__bulk225_unregistered_safe_probe__',contractTests:'PASS',sourceScan:'PASS',authenticatedRuntimeParity:'NOT_VERIFIED',allNativeRoutesProven:'NOT_VERIFIED',productionReady:'NOT_CERTIFIED'};
 mkdirSync(dirname(full(files.reportJson)),{recursive:true});
 writeFileSync(full(files.reportJson),JSON.stringify(report,null,2)+'\n');
 writeFileSync(full(files.reportMd),[
  '# BULK225 — Default-deny legacy Express bridge','',
  'Status: bridge source gated by default; **100% native migration NOT yet certified**.','',
  'Master flag `SOURCEINDIA_LEGACY_BRIDGE_ENABLED` is absent/0 by default. Enabling it alone cannot bypass the existing production, write, ticket or side-effectful GET gates. Do not enable on production.','',
  '## Patched files',...changed.filter(x=>x.startsWith('src/')).map(x=>'- `'+x+'`'),'',
  '## Verification','- Contract tests: PASS on local source','- Source inventory generated and not silently treated as response parity','- Production build and seven-method bridge-off HTTP check: USER RUN REQUIRED','- Authenticated Admin/Buyer/Seller, media and isolated QA writes: PENDING','',
  'See `bulk225-full-src-closeout.md` for individual source references and acceptance checklist.','',
 ].join('\n'));
 console.log('BULK225 applied safely. Modified '+changed.length+' files. No DB, React or schema modifications.');
 console.log('Run: npm run build; node scripts/check-bulk225-http.mjs; node scripts/compare-bulk225-readonly.mjs');
} catch (error) {
 if(applied){for(const [rel,old] of originals){if(old===null){if(existsSync(full(rel)))unlinkSync(full(rel));}else{mkdirSync(dirname(full(rel)),{recursive:true});writeFileSync(full(rel),old,'utf8');}}
  for(const [rel,old] of reportOriginals){if(old===null){if(existsSync(full(rel)))unlinkSync(full(rel));}else{mkdirSync(dirname(full(rel)),{recursive:true});writeFileSync(full(rel),old);}}
  console.error('BULK225 rollback: restored staged source files (in-memory originals).');
 }
 console.error(error?.message||String(error));process.exitCode=1;
}
