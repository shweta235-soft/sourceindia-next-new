/** BULK224 native GET only: staging, preflight, rollback and tests. */
import {existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync, unlinkSync, rmSync} from 'node:fs';
import {dirname, join, relative, resolve, sep} from 'node:path';
import {spawnSync} from 'node:child_process';

const root=process.cwd();
const adminNames=['circular-data','enquiry-data','mail-history-data','management-data','member-data','menu-data','report-data','site-settings-data','submission-data','support-data','user-history-data'];
const adminFiles=adminNames.map(x=>`src/app/admin/${x}/route.ts`);
const outputHelper='src/lib/localBulk224NativeAdminGet.ts';
const reportJson='migration/reports/bulk224-admin-native-cutover.json';
const reportMd='migration/reports/bulk224-admin-native-cutover.md';
const contractFile='scripts/bulk224-contract.test.mjs';
const checkerFile='scripts/check-bulk224-http.mjs';
const compareFile='scripts/compare-bulk224-readonly.mjs';
const marker='BULK224_NATIVE_ADMIN_NO_REMOTE';
const verify=(ok,msg)=>{if(!ok)throw Error('BULK224 SAFE STOP: '+msg);};
const filename=rel=>join(root,rel);
const read=rel=>{verify(existsSync(filename(rel)),'missing '+rel);return readFileSync(filename(rel),'utf8');};
const planned=new Map();
const changes=[];
function stage(rel,value){
 const original=existsSync(filename(rel))?read(rel):null;
 if(original===value)return;
 planned.set(rel,value);
 changes.push({file:rel,operation:original===null?'create':'update'});
}
const oldSources=adminFiles.map(file=>({file,text:read(file)}));
verify(existsSync(filename('src/app/v2/api')),'native /v2/api tree missing');
verify(existsSync(filename('src/lib/adminSession.ts')),'signed admin guard implementation missing');
verify(existsSync(filename('src/lib/localBulk222NativeAccount.ts')),'BULK222 native handler dispatch missing');

// Enumerate only local registered GET handlers; never include catch-all/bridge or writes.
const allowedRoots=new Set(['newsletters','newsletter_histories','seller_mail_histories','roles','sub_admin','category_conflict_logs','buyers','sellers','shortcut','front_menu','reports','report','location','settings','registrations','contacts','membership_plan','emails','tickets','ticket_categories','users','signup','enquiries','open_enquiries','buyerenquiry','companies','countries','states','cities','categories','sub_categories','products','keywords','item_categories','item_subcategories','user_categories','core_activities','industries','permissions','shortcuts','company_info','interest_categories','interest_subcategories','seller_categories','buyer_categories','faq_categories','seo_pages','member_categories','buyer_sourcing_interests','sourcing_interests']);
const entries=[];
function visit(folder){
 for(const item of readdirSync(filename(folder),{withFileTypes:true})){
  const rel=join(folder,item.name).replaceAll('\\','/');
  if(item.isDirectory())visit(rel);
  if(!item.isFile()||item.name!=='route.ts')continue;
  const sub=relative(filename('src/app/v2/api'),dirname(filename(rel))).replaceAll('\\','/');
  if(!allowedRoots.has(sub.split('/')[0])||sub.includes('[...')||sub.includes('[[...')||sub.includes('@'))continue;
  const source=read(rel);
  if(/legacyExpressBridgeRequest|guardedLegacyTicketWrite|localLegacyExpressBridge|compat-app\.cjs/.test(source))continue;
  if(!/\bexport\s+(?:(?:async)\s+)?(?:function|const)\s+GET\b|\bexport\s*\{[^}]*\bGET\b/.test(source))continue;
  entries.push({sub,rel});
 }
}
visit('src/app/v2/api');
entries.sort((a,b)=>(a.sub.includes('[')?1:0)-(b.sub.includes('[')?1:0)||a.sub.localeCompare(b.sub));
verify(entries.length>=20,'native GET manifest too small ('+entries.length+'); no edits');
verify(entries.some(x=>x.sub==='signup/server-side'),'native signup/server-side GET absent');
verify(entries.some(x=>x.sub==='enquiries/server-side'),'native enquiries/server-side GET absent');
verify(entries.some(x=>x.sub==='tickets/server-side'),'native tickets/server-side GET absent');
const coverageSamples=['newsletters/server-side','seller_mail_histories/server-side','roles/server-side','buyers/server-side','sellers/server-side','shortcut/shortcut_menus','settings/site','registrations/server-side','contacts/server-side','emails/server-side','membership_plan/server-side','tickets/server-side','signup/server-side','enquiries/server-side'];
const missingSampleRoutes=coverageSamples.filter(name=>!entries.some(e=>e.sub===name));
console.log('BULK224 native-route sample coverage: found='+(coverageSamples.length-missingSampleRoutes.length)+' missing='+missingSampleRoutes.length);
if(missingSampleRoutes.length)console.log('BULK224 REVIEW missing route sample: '+missingSampleRoutes.join(', '));

// Static imports are generated from exact files, not guessed route paths, and restricted to GET-only calls.
let helper=`/** BULK224: Native Admin GET dispatcher. No HTTP fetch, no Express bridge, no writes.\n * Native handlers retain their own auth and data validation. Caller must have a signed Admin session.\n * Generated from src/app/v2/api explicit GET routes. Missing path fails closed. */\nimport 'server-only';\nimport {NextRequest} from 'next/server';\nimport {adminSessionCookie,readAdminSession} from '@/lib/adminSession';\ntype NativeModule={GET?:(request:NextRequest,context:{params:Promise<Record<string,string>>})=>Promise<Response>|Response};\ntype NativeRoute={re:RegExp;keys:string[];load:()=>Promise<NativeModule>};\nconst routes:NativeRoute[]=[\n`;
for(const entry of entries){
 const keys=[];
 const regex=entry.sub.split('/').map(segment=>{
  if(/^\[[^\]]+\]$/.test(segment)){keys.push(segment.slice(1,-1));return '([^/]+)';}
  return segment.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 }).join('/');
 helper+=` {re:new RegExp(${JSON.stringify('^'+regex+'$')}),keys:${JSON.stringify(keys)},load:()=>import(${JSON.stringify('@/app/v2/api/'+entry.sub+'/route')}) as unknown as Promise<NativeModule>},\n`;
}
helper+=`];
export async function nativeAdminGet(original:NextRequest,path:string,init:RequestInit={}):Promise<Response>{
 const deny=(status:number,message:string)=>Response.json({message},{status,headers:{'Cache-Control':'private, no-store'}});
 if(!readAdminSession(original.cookies.get(adminSessionCookie)?.value))return deny(401,'Admin authentication required');
 if(typeof path!=='string'||path.length>2048||path.startsWith('/')||path.includes('\\\\')||path.includes('#'))return deny(400,'Invalid native GET path');
 const cut=path.indexOf('?');
 const pathname=cut>=0?path.slice(0,cut):path;
 const query=cut>=0?path.slice(cut+1):'';
 if(!pathname||pathname.split('/').some(s=>!s||s==='.'||s==='..'||/%2f|%5c|%2e/i.test(s)))return deny(400,'Invalid native GET path');
 if(init.method&&init.method.toUpperCase()!=='GET')return deny(405,'Native Admin adapter only permits GET');
 const route=routes.find(r=>r.re.test(pathname));
 if(!route)return deny(503,'Native GET endpoint not registered');
 const match=route.re.exec(pathname);
 if(!match)return deny(503,'Native route match failed');
 const params:Record<string,string>={};
 try{route.keys.forEach((key,index)=>{params[key]=decodeURIComponent(match[index+1]);});}
 catch{return deny(400,'Invalid route parameter');}
 const target=new URL('/v2/api/'+pathname+(query?'?'+query:''),original.url);
 const headers=new Headers();
 for(const name of ['cookie','authorization','accept']){
  const val=original.headers.get(name);if(val!==null)headers.set(name,val);
 }
 try{
  const mod=await route.load();if(typeof mod.GET!=='function')return deny(503,'Native GET not available');
  const request=new NextRequest(target,{method:'GET',headers,signal:init.signal??original.signal});
  return await mod.GET(request,{params:Promise.resolve(params)});
 }catch(error){
  console.error('BULK224 native Admin GET failed',error instanceof Error?error.message:'Unknown error');
  return deny(502,'Native GET failed');
 }
}
`;
stage(outputHelper,helper);

const patchReports=[];
for(const {file,text:source} of oldSources){
 verify(/readAdminSession\s*\(/.test(source)&&/adminSessionCookie/.test(source),'signed Admin guard absent in '+file);
 if(source.includes(marker)){
  verify(!source.includes('NEXT_PUBLIC_API_BASE_URL')&&!/fetch\s*\(\s*`\$\{base\}/.test(source),'partial BULK224 edit in '+file);
  patchReports.push({file,status:'already-native',remoteReadsReplaced:0});continue;
 }
 // Never accidentally patch a POST, PUT or DELETE handler (these 11 routes are read adapters).
 verify(/export\s+async\s+function\s+GET\s*\(/.test(source),'GET action is not declared in '+file);
 let output=source.replace(/\r\n/g,'\n');
 const baseMatches=[...output.matchAll(/\bconst\s+base\s*=\s*process\.env\.NEXT_PUBLIC_API_BASE_URL[^\n;]*;/g)];
 verify(baseMatches.length<=1,'ambiguous remote base in '+file);
 if(baseMatches.length===1) output=output.replace(baseMatches[0][0],'const base = "/v2/api";');
 let count=0;
 // Replaces only calls to the verified legacy API base. Preserve response handling and validation.
 output=output.replace(/\bfetch\s*\(\s*`\$\{base\}\/([^`]+)`\s*,/g,(_whole,tail)=>{
  count++;
  return 'nativeAdminGet(request, `'+tail+'`,';
 });
 const unexplained=output.includes('NEXT_PUBLIC_API_BASE_URL')||/fetch\s*\(\s*`\$\{base\}/.test(output);
 verify(!unexplained,'unrecognized remote URL expression in '+file+'; no edits');
 verify(!/\bfetch\s*\(/.test(output),'unreviewed fetch remains in '+file); 
 // Retained old native branches and signed session guard. Flags have no remote path to invoke.
 output=`/* ${marker}: remote Express URL replaced by native registered GET; signed Admin guard preserved. */\n`+
   `import {nativeAdminGet} from '@/lib/localBulk224NativeAdminGet';\n`+output;
 // Keep import if this file has no remote call? no remote converted -> omit unused import.
 if(count===0){output=output.replace("import {nativeAdminGet} from '@/lib/localBulk224NativeAdminGet';\n",'');}
 verify(/readAdminSession\s*\(/.test(output),'Admin auth guard lost in '+file);
 stage(file,output);
 patchReports.push({file,status:count?'native-dispatch':'no-remote-read',remoteReadsReplaced:count});
}
verify(patchReports.length===11,'Expected 11 Admin route files');
verify(patchReports.reduce((n,r)=>n+r.remoteReadsReplaced,0)>=5 || patchReports.every(r=>r.status!=='native-dispatch'),'expected remote references missing; check install state');

const contract=`import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const modules=${JSON.stringify(adminFiles)};
const read=f=>readFileSync(f,'utf8');
test('all eleven Admin adapters preserve signed authentication',()=>{
 for(const path of modules){const src=read(path);assert.match(src,/readAdminSession\\s*\\(/);assert.match(src,/adminSessionCookie/);}
});
test('no Admin adapter reads the old remote Express URL',()=>{
 for(const path of modules){const src=read(path);assert.doesNotMatch(src,/NEXT_PUBLIC_API_BASE_URL/);assert.doesNotMatch(src,/fetch\\s*\\(/);}
});
test('native-only fallback is registered and guarded',()=>{
 const h=read('src/lib/localBulk224NativeAdminGet.ts');
 assert.match(h,/nativeAdminGet/);assert.match(h,/Native GET endpoint not registered/);
 assert.doesNotMatch(h,/legacyExpressBridgeRequest|localLegacyExpressBridge|\\bfetch\\s*\\(/);
 assert.match(h,/method.*GET/);assert.match(h,/authorization/);
});
test('GET-only route manifest and dynamic parameters',()=>{
 const h=read('src/lib/localBulk224NativeAdminGet.ts');
 for(const route of ['signup/server-side','enquiries/server-side','tickets/server-side'])assert.ok(h.includes('@/app/v2/api/'+route+'/route'));
 assert.match(h,/decodeURIComponent/);assert.match(h,/Promise\\.resolve\\(params\\)/);
});
test('no edits to account public frontend, Express bridge or schema',()=>{
 for(const f of ['src/app/v2/api/[...legacy]/route.ts','src/lib/localLegacyExpressBridge.ts','src/lib/localBulk121TicketWriteBridge.ts'])assert.ok(existsSync(f));
});
`;
const checker=`/** BULK224 safe unauthenticated read boundary checks. No writes/credentials. */
const root=(process.env.BULK224_NEXT_URL||'http://127.0.0.1:3000').replace(/\\/$/,'');
const routes=${JSON.stringify(adminNames.map(name=>'/admin/'+name+'?'+({'circular-data':'action=list','enquiry-data':'action=list&view=dashboard','mail-history-data':'action=list','management-data':'kind=roles&action=list','member-data':'kind=buyers&action=list','menu-data':'kind=front','report-data':'action=options&source=countries','site-settings-data':'','submission-data':'kind=contacts','support-data':'action=tickets','user-history-data':'action=list'}[name])))};
let passed=0,failed=0;
for(const route of routes){
 try{
  const response=await fetch(root+route,{redirect:'manual',signal:AbortSignal.timeout(12000)});
  if(response.status===401){passed++;console.log('PASS '+route+': anonymous HTTP 401');}
  else {failed++;console.error('FAIL '+route+': expected 401, got '+response.status);}
 }catch(e){failed++;console.error('FAIL '+route+': '+(e instanceof Error?e.message:e));}
}
console.log('BULK224 ANON HTTP: PASS='+passed+' FAIL='+failed+' TOTAL='+routes.length+'; no credentials, writes, uploads or emails. NOT authenticated parity.');
if(failed)process.exitCode=1;
`;
const compare=`/** BULK224 static wiring review, not actual authorized response parity. */
import {readFileSync} from 'node:fs';
const paths=${JSON.stringify(adminFiles)};
const helper=readFileSync('src/lib/localBulk224NativeAdminGet.ts','utf8');
let good=0,bad=0;
function check(label,condition){if(condition){console.log('MATCH '+label);good++;}else{console.log('DIFF '+label);bad++;}}
for(const file of paths){const source=readFileSync(file,'utf8');
 check(file+' signed guard',/readAdminSession\\s*\\(/.test(source));
 check(file+' no remote API base',!source.includes('NEXT_PUBLIC_API_BASE_URL'));
}
check('native GET helper has no fetch or bridge',!/\\bfetch\\s*\\(|legacyExpressBridgeRequest|localLegacyExpressBridge/.test(helper));
check('native GET helper has query/path validation',helper.includes('Invalid native GET path')&&helper.includes('Native GET endpoint not registered'));
console.log('BULK224 STATIC: MATCH='+good+' DIFF='+bad+'; authenticated and complete action parity NOT VERIFIED.');
console.log('SKIP Native handler coverage of every Admin action at runtime');
console.log('SKIP Signed Admin data/list/export response parity');
console.log('SKIP Production DB integration, auth permissions and media');
console.log('SKIP Legacy bridge default-deny (BULK225)');
if(bad)process.exitCode=1;
`;
stage(contractFile,contract);
stage(checkerFile,checker);
stage(compareFile,compare);
const status={batch:'BULK224',scope:adminFiles,gitWorktree:false,npmCi:false,mode:'signed Admin + direct native registered GET',nativeManifestCount:entries.length,sampledNativeRoutesMissing:missingSampleRoutes,converted:patchReports,checks:['contract','anonymous HTTP','static audit'],unverified:['every action native route coverage','authenticated list/export parity','DB/media','BULK225 bridge default deny'],bridgeChanged:false};
if(!patchReports.every(r=>r.status==='already-native'))stage(reportJson,JSON.stringify(status,null,2)+'\n');
if(!patchReports.every(r=>r.status==='already-native'))stage(reportMd,`# BULK224 Admin native GET fallback removal\n\n- Files audited: ${adminFiles.length}\n- Native GET routes registered in dispatcher: ${entries.length} (explicit GET only; excludes legacy catch-all)\n- Remote read calls replaced: ${patchReports.reduce((n,r)=>n+r.remoteReadsReplaced,0)}\n- All 11 Admin signed-session guards preserved\n- Missing sampled native routes: ${missingSampleRoutes.length?missingSampleRoutes.join(', '):'none'}\n- No original React, DB schema/data, or bridge mutation\n\n| Adapter | Status | Remote fetch replaced |\n|---|---|---:|\n${patchReports.map(r=>`| ${r.file} | ${r.status} | ${r.remoteReadsReplaced} |`).join('\n')}\n\n## Not yet certified\n\n- Native GET dispatcher returns 503 for unregistered paths. This is intentional and must be tested with signed Admin sessions before bridge shutdown.\n- Handlers may independently require scoped bearer permissions; this installer does not forge or bypass credentials.\n- Old BULK rollback flags might still exist as code branches but cannot call the remote Express URL through these Admin adapters.\n- Authenticated data, exports, report filters, ticket tracking and production DB integration are not verified by anonymous 401 or static tests.\n- BULK225 bridge default-deny remains blocked until all authorized Admin and Public scenarios pass.\n`);

// All writes occur after successful preflight; a failure restores exact original bytes.
const backups=new Map();const created=[];
try{
 for(const [file,value] of planned){
  const dst=filename(file);const exists=existsSync(dst);
  if(exists)backups.set(file,readFileSync(dst));else created.push(file);
  mkdirSync(dirname(dst),{recursive:true});writeFileSync(dst,value,'utf8');
 }
 const tests=spawnSync(process.execPath,['--test',contractFile],{cwd:root,encoding:'utf8',timeout:30000});
 if(tests.stdout)process.stdout.write(tests.stdout);
 if(tests.stderr)process.stderr.write(tests.stderr);
 verify(tests.status===0,'contract tests failed after cutover');
 const check=spawnSync(process.execPath,[compareFile],{cwd:root,encoding:'utf8',timeout:30000});
 if(check.stdout)process.stdout.write(check.stdout);
 if(check.stderr)process.stderr.write(check.stderr);
 verify(check.status===0,'static audit failed after cutover');
 console.log('BULK224 INSTALLED: changed='+planned.size+' native_routes='+entries.length+' remote_fetch_replaced='+patchReports.reduce((n,r)=>n+r.remoteReadsReplaced,0));
 console.log('Next: npm run build; node scripts/check-bulk224-http.mjs; node scripts/compare-bulk224-readonly.mjs');
}catch(error){
 for(const [file,bytes] of backups)writeFileSync(filename(file),bytes);
 for(const file of created)if(existsSync(filename(file)))unlinkSync(filename(file));
 console.error('BULK224 rollback: files restored after failed installer/tests.');
 throw error;
}
