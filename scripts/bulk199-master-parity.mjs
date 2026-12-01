/**
 * BULK199 — One master Express→Next.js parity EVIDENCE runner for all 516 registrations.
 * Default: static read-only source scan. Output writes only migration/reports/bulk199-*.
 * Optional: --http-safe with two distinct LOCAL loopback HTTP origins; GET-only curated
 * fixtures, NO authentication tokens, NO uploads, NO side-effectful GETs, NO HTTP writes.
 * Structural coverage and a single HTTP comparison NEVER prove full behavior parity.
 */
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join,dirname,resolve,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';

const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const OUTDIR=join(PROJECT,'migration','reports');
const CSV=join(PROJECT,'migration','phase57-express-endpoints.csv');
const AUDIT=join(PROJECT,'migration','reports','bulk196-full-method-coverage.json');
const SOURCE_ROOT=join(PROJECT,'src');
const MAX_SOURCE_FILES=75;
const METHODS=new Set(['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS']);
const RISKY_GET=/(?:\btrack(?:-open|-ticket)?\b|sendmail-cron|send-mail|bulk-resend|\bresend\b|openenquiry-entry|insert-from-company|product-keyword-update|\bimport\b|\bexport\b|\bdownload\b)/i;
const TRACKING_GET=/(track-open|support-ticket\/track|\/verify|\/otp|\/pixel)/i;
const CREDENTIAL_PATH=/(?:\blogin\b|\/auth\b|password|otp|impersonat|session|\/signup\/|\/register\b)/i;
const MESSAGE_PATH=/(send-message|sendmail|send-mail|send-email|resend|cron|track-open)/i;
const STORAGE_PATH=/(\/upload|\/images?|\/attachments?|\/files?\/|\/import)/i;
const SENSITIVE_WORDS=/(password|secret|credential|token|authorization|cookie|email|mobile|phone)/i;
const FALLBACK_LINK=/(legacyExpressBridgeRequest|localLegacyExpressBridge|\.\.\.legacy|\[\.\.\.legacy\])/;
const REMOTE_HINT=/(NEXT_PUBLIC_API_BASE_URL|process\.env\.(?:API_BASE_URL|LIVE_API_BASE_URL|REMOTE_API_URL)|https?:\/\/(?:api\.|www\.)|upstream)/;
const PLACEHOLDER_HINT=/(\b501\b|NOT_IMPLEMENTED|TODO_IMPLEMENT|not implemented|IMPLEMENT_ME)/i;

export function normalizePath(value){
 return (String(value??'').split('?')[0].replace(/\/$/,'').replace(/\[[^\]]+\]/g,':param').replace(/:[A-Za-z_][\w-]*/g,':param')||'/');
}
export function riskFor(method,path){
 const p=String(path).toLowerCase();
 if(method==='GET'&&RISKY_GET.test(p))return 'UNSAFE_GET_OR_EXTERNAL_EFFECT';
 if(method==='GET'&&TRACKING_GET.test(p))return 'GET_TRACKING_OR_AUTH_EFFECT';
 if(method==='DELETE')return 'DELETE_OR_SOFT_DELETE';
 if(method==='POST'||method==='PUT'||method==='PATCH'){
  if(CREDENTIAL_PATH.test(p))return 'AUTH_OR_CREDENTIAL_WRITE';
  if(MESSAGE_PATH.test(p))return 'MESSAGE_OR_EMAIL_WRITE';
  if(STORAGE_PATH.test(p))return 'UPLOAD_OR_STORAGE_WRITE';
  return 'DB_OR_WORKFLOW_WRITE';
 }
 if(CREDENTIAL_PATH.test(p))return 'AUTHENTICATED_OR_CREDENTIAL_READ';
 if(STORAGE_PATH.test(p))return 'FILE_OR_STORAGE_GET';
 if(MESSAGE_PATH.test(p))return 'EMAIL_OR_TRACKING_GET';
 return 'READ_CANDIDATE_UNVERIFIED';
}
export function isLocalHttpOrigin(value){
 try{
  const url=new URL(value);
  return url.protocol==='http:' && ['127.0.0.1','localhost','[::1]'].includes(url.hostname)
   && !url.username && !url.password && url.search==='' && url.hash==='' && (url.pathname==='/' || url.pathname==='');
 }catch{return false;}
}
/** Only the fixed impossible-ID literal in our read-only fixtures is a path parameter. */
const fixtureKey=(path)=>normalizePath(path).replace(/\/999999999999999(?=\/|$)/g,'/:param');
/** Optional read-only differential cases. NEVER expand automatically to all GETs. */
export const SAFE_SAMPLES=Object.freeze([
 '/v2/api/activities/count',
 '/v2/api/activities/server-side?page=1&limit=2',
 '/v2/api/activities/999999999999999',
 '/v2/api/core_activities/count',
 '/v2/api/core_activities/server-side?page=1&limit=2',
 '/v2/api/core_activities/999999999999999',
 '/v2/api/faqcategories/server-side?page=1&limit=2',
 '/v2/api/faq_categories/server-side?page=1&limit=2',
 '/v2/api/faqs/count',
 '/v2/api/seo_pages/count',
 '/v2/api/products/count',
 '/v2/api/products/server-side?page=1&limit=2',
 '/v2/api/knowledge_center/count',
 '/v2/api/membership_plans/?is_delete=0',
 '/v2/api/membership_plans/?is_delete=1',
 '/v2/api/roles/server-side?page=1&limit=2',
 '/v2/api/location/countries'
]);
export function curatedSamples(legacyRows){
 const set=new Set(legacyRows.filter(x=>x.method==='GET').map(x=>normalizePath(x.path)));
 const out=SAFE_SAMPLES.filter(x=>set.has(fixtureKey(x)) && !RISKY_GET.test(x) && !TRACKING_GET.test(x));
 if(out.length<12)throw Error('Unexpected original inventory: safe sample set changed; refusing network requests.');
 return out;
}
export function mismatchFields(a,b,limit=8){
 const diff=[];
 const visit=(x,y,path,depth)=>{
  if(diff.length>=limit||Object.is(x,y))return;
  if(depth>=6){diff.push(path||'$');return;}
  if(Array.isArray(x)&&Array.isArray(y)){
   if(x.length!==y.length)diff.push((path||'$')+'.length');
   for(let i=0;i<Math.min(x.length,y.length,3)&&diff.length<limit;i++)visit(x[i],y[i],(path||'$')+`[${i}]`,depth+1);
   return;
  }
  if(x!==null&&y!==null&&typeof x==='object'&&typeof y==='object'&&!Array.isArray(x)&&!Array.isArray(y)){
   for(const key of new Set([...Object.keys(x),...Object.keys(y)])){
    if(diff.length>=limit)break;
    // Never print dynamic key strings or sensitive values. Only safe field-path segments.
    const safeKey=/^[A-Za-z_][A-Za-z0-9_]{0,50}$/.test(key)&&!SENSITIVE_WORDS.test(key)?key:'[field]';
    const next=path?path+'.'+safeKey:safeKey;
    if(!Object.hasOwn(x,key)||!Object.hasOwn(y,key))diff.push(next+' (missing)');
    else visit(x[key],y[key],next,depth+1);
   }
   return;
  }
  diff.push(path||'$');
 };
 visit(a,b,'',0);
 return [...new Set(diff)];
}
const parseCsv=(input)=>{
 const rows=[];let row=[],cell='',quoted=false;
 const src=String(input).replace(/^\uFEFF/,'');
 for(let i=0;i<src.length;i++){
  const c=src[i];
  if(c==='"') { if(quoted&&src[i+1]==='"'){cell+='"';i++;}else quoted=!quoted; }
  else if(c===','&&!quoted){row.push(cell);cell='';}
  else if((c==='\r'||c==='\n')&&!quoted){if(c==='\r'&&src[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x!==''))rows.push(row);row=[];cell='';}
  else cell+=c;
 }
 if(quoted)throw Error('Unclosed CSV quote');
 if(row.length||cell!==''){row.push(cell);rows.push(row);}
 const [keys,...values]=rows;
 return values.map(row=>Object.fromEntries(keys.map((key,i)=>[key,row[i]??''])));
};
const relFromRoot=(abs)=>relative(PROJECT,abs).replaceAll('\\','/');
const moduleCandidates=(base,source)=>{
 const links=[];
 for(const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(|\brequire\s*\()\s*['"]([^'"]+)['"]/g)){
  const spec=match[1];let abs;
  if(spec.startsWith('@/'))abs=join(PROJECT,'src',spec.slice(2));
  else if(spec.startsWith('.'))abs=resolve(dirname(base),spec);
  else continue;
  for(const f of [abs,abs+'.ts',abs+'.tsx',abs+'.js',abs+'.mjs',join(abs,'index.ts')])if(existsSync(f)&&(f===SOURCE_ROOT||f.startsWith(SOURCE_ROOT+sep))){
   links.push(f);break;
  }
 }
 return links;
};
function evidenceFor(files){
 const todo=files.filter(x=>typeof x==='string'&&!x.includes('[...legacy]')).map(x=>join(PROJECT,x));
 const visited=new Set();const snippets=[];let depthLimit=false;
 while(todo.length&&visited.size<MAX_SOURCE_FILES){
  const name=todo.shift();if(!existsSync(name)||visited.has(name))continue;visited.add(name);
  const src=readFileSync(name,'utf8');
  const hints=[];
  if(PLACEHOLDER_HINT.test(src))hints.push('POSSIBLE_501_OR_PLACEHOLDER');
  if(REMOTE_HINT.test(src))hints.push('POSSIBLE_REMOTE_PROXY');
  if(FALLBACK_LINK.test(src))hints.push('POSSIBLE_LEGACY_BRIDGE');
  if(hints.length)snippets.push({file:relFromRoot(name),signals:hints});
  for(const link of moduleCandidates(name,src))if(!visited.has(link))todo.push(link);
 }
 if(todo.length)depthLimit=true;
 const kinds=[...new Set(snippets.flatMap(x=>x.signals))];
 return {files_inspected:visited.size,scan_truncated:depthLimit,signals:kinds,evidence_files:snippets.slice(0,8)};
}
const makeIndex=(inventory,original)=>{
 const evidenceCache=new Map();
 return inventory.rows.map((row,i)=>{
  const originalRow=original[i];
  if(row.method!==originalRow.method || normalizePath(row.path)!==normalizePath(originalRow.legacy_path))
   throw Error(`BULK196 report row mismatch at #${i+1}`);
  const handlerFiles=row.handler_files||[];
  const key=handlerFiles.join('|');
  if(!evidenceCache.has(key))evidenceCache.set(key,evidenceFor(handlerFiles));
  return {
   row:i+1,method:row.method,path:row.path,express_router:originalRow.route_file,
   native_coverage:row.category,handler_files:handlerFiles,
   risk:riskFor(row.method,row.path),static_evidence:evidenceCache.get(key),
   behavioral_parity:'NOT_VERIFIED',
   verified_contracts:[],
   http_sample:null
  };
 });
};
const bodyLimited=async(res)=>{
 const len=Number(res.headers.get('content-length')||0);
 if(len>1024*1024)throw Error('Response too large');
 let total=0,parts=[];
 if(!res.body)return '';
 for await (const chunk of res.body){total+=chunk.length;if(total>1024*1024)throw Error('Response too large');parts.push(Buffer.from(chunk));}
 return Buffer.concat(parts).toString('utf8');
};
async function getOnce(base,path){
 const u=new URL(path,base);
 const res=await fetch(u,{method:'GET',headers:{accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(12000),cache:'no-store'});
 const raw=await bodyLimited(res);let data;
 try{data=JSON.parse(raw);}catch{data=raw.slice(0,500);}
 return {status:res.status,data};
}
async function compareSafely(rows,legacyUrl,nextUrl){
 if(!isLocalHttpOrigin(legacyUrl)||!isLocalHttpOrigin(nextUrl))throw Error('BULK199 only accepts HTTP loopback origins (no tokens, credentials or external hosts).');
 if(new URL(legacyUrl).origin===new URL(nextUrl).origin)throw Error('Legacy and Next origins must be different.');
 const samples=curatedSamples(rows);
 const summary={compared:0,match:0,diff:0,error:0,skipped:516-samples.length};
 for(const testPath of samples){
  const r=rows.find(x=>x.method==='GET'&&normalizePath(x.path)===fixtureKey(testPath));
  if(!r)throw Error('Selected sample not in original inventory');
  const entry={request:testPath,comparison:'NOT_RUN'};
  try{
   const [left,right]=await Promise.all([getOnce(legacyUrl,testPath),getOnce(nextUrl,testPath)]);
   summary.compared++;
   entry.legacy_status=left.status;entry.native_status=right.status;
   if(left.status>=500||right.status>=500){entry.comparison='SERVICE_ERROR';summary.error++;}
   else if(left.status===right.status&&isDeepStrictEqual(left.data,right.data)){
    entry.comparison='MATCH_SINGLE_ANONYMOUS_GET_SAMPLE';summary.match++;
   } else {
    const details=mismatchFields(left.data,right.data);
    entry.comparison='DIFF';entry.difference_field_paths=details;
    summary.diff++;
   }
  }catch(e){entry.comparison='REQUEST_ERROR';entry.error_kind=e?.name==='TimeoutError'?'Timeout':e?.message==='Response too large'?'Oversize':'Network/Unavailable';summary.error++;}
  r.http_sample=entry;
  if(entry.comparison==='MATCH_SINGLE_ANONYMOUS_GET_SAMPLE')r.verified_contracts.push('SINGLE_ANONYMOUS_GET_EXAMPLE');
  console.log(`${entry.comparison.padEnd(34)} GET ${testPath} [${entry.legacy_status??'-'} / ${entry.native_status??'-'}]`);
 }
 return summary;
}
const markdown=(data)=>{
 const missing=data.rows.filter(x=>x.native_coverage!=='NATIVE_METHOD_PRESENT'&&x.native_coverage!=='EXPLICIT_REWRITE_TO_NATIVE');
 const placeholders=data.rows.filter(x=>x.static_evidence.signals.includes('POSSIBLE_501_OR_PLACEHOLDER'));
 const proxies=data.rows.filter(x=>x.static_evidence.signals.includes('POSSIBLE_REMOTE_PROXY')||x.static_evidence.signals.includes('POSSIBLE_LEGACY_BRIDGE'));
 const riskCounts={};for(const row of data.rows)riskCounts[row.risk]=(riskCounts[row.risk]||0)+1;
 return [
  '# BULK199 — Master Express→Next.js parity evidence', '',
  `Generated: ${data.generated_at}`, '',
  `Original Express registrations: **${data.counts.original}**`,
  `Native method/path coverage: **${data.counts.native}**`,
  `Structural gaps: **${data.counts.structural_gaps}**`,
  `Fully behavior-parity-verified by this run: **0 / 516** (not claimed)`,
  data.http?`Anonymous safe GET samples compared: **${data.http.compared}**; matches ${data.http.match}, differences ${data.http.diff}, errors ${data.http.error}`:
  'HTTP comparisons: **NOT RUN** (default safe static mode)',
  '', '## Limitations',
  '- Method exports and compilation are not business parity.',
  '- Dependency scans identify *possible* placeholders/proxies, not confirmed reachable failures.',
  '- A matching anonymous GET sample is not full route parity.',
  '- POST/PUT/PATCH/DELETE, side-effectful GETs, auth, OTP, mail, uploads and destructive flows were NOT executed.',
  '- The original and Next processes need the same disposable read-only database snapshot for meaningful sample comparison.',
  '- No customer records, response bodies, secrets, email addresses or tokens are stored.',
  '', '## Risk categories', '', '| Risk | Registrations |','|---|---:|',
  ...Object.entries(riskCounts).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`| ${k} | ${v} |`),
  '', `## Static signals (possible only)`, '',
  `- Possible 501/placeholder dependency: ${placeholders.length} registration(s)`,
  `- Possible remote/proxy dependency: ${proxies.length} registration(s)`,
  '', '## Priority source-level review (signals, not confirmed defects)', '',
  ...[...placeholders,...proxies].filter((r,i,a)=>a.indexOf(r)===i).slice(0,15).map(r=>`- ${r.method} ${r.path}: ${r.static_evidence.signals.join(', ')}`),
  '', '## Side-effectful GETs to exclude from smoke testing', '',
  ...data.rows.filter(r=>r.risk==='UNSAFE_GET_OR_EXTERNAL_EFFECT'||r.risk==='GET_TRACKING_OR_AUTH_EFFECT').slice(0,20).map(r=>`- ${r.method} ${r.path}`),
  '', '## Structural gaps', '',
  ...(missing.length?missing.map(x=>`- ${x.method} ${x.path} — ${x.native_coverage}`):['No structural gaps in this scan.']),
  '', '## Next verification', '',
  '1. Resolve unconverted paths and static placeholder/proxy flags through actual source-level inspection.',
  '2. Compare authenticated reads against an isolated identical snapshot.',
  '3. Test authorized writes/OTP/email/files in disposable QA DB + sink only, with transaction rollback.',
  '4. Record per-route evidence before marking any route fully parity verified.',
  '', 'Complete per-route ledger: `migration/reports/bulk199-master-parity.json`', ''
 ].join('\n');
};

export async function run(args=process.argv.slice(2)){
 const known=new Set(['--http-safe','--help']);
 if(args.includes('--help')){
  console.log('Usage: node scripts/bulk199-master-parity.mjs [--http-safe --legacy=http://127.0.0.1:5000 --next=http://127.0.0.1:3000]');
  console.log('Default: static-only. Optional mode makes ONLY 17 curated anonymous read-only GET comparisons to LOCAL HTTP origins.');
  return null;
 }
 if(args.some(x=>!known.has(x)&&!x.startsWith('--legacy=')&&!x.startsWith('--next=')))throw Error('Unknown command-line argument. Use --help.');
 if(!existsSync(CSV))throw Error('Missing original Express CSV at migration/phase57-express-endpoints.csv');
 const raw=readFileSync(CSV,'utf8');const original=parseCsv(raw);
 if(original.length!==516||new Set(original.map(x=>x.method+' '+normalizePath(x.legacy_path))).size!==516)throw Error('Original inventory changed or has duplicate keys. Refusing parity claims.');
 if(!original.every(x=>METHODS.has(x.method)))throw Error('Unexpected HTTP method in source');
 const auditor=join(PROJECT,'scripts/bulk196-inventory.mjs');
 if(!existsSync(auditor))throw Error('Missing BULK196 scanner; required for BOTH API trees + rewrites.');
 execFileSync(process.execPath,[auditor],{cwd:PROJECT,encoding:'utf8',timeout:30000,stdio:'pipe'});
 const audit=JSON.parse(readFileSync(AUDIT,'utf8'));
 if(audit.counts.express_registrations!==516||audit.rows.length!==516)throw Error('BULK196 audit did not verify 516 original registrations');
 const csvSha=createHash('sha256').update(raw).digest('hex');
 if(audit.inventory_sha256!==csvSha)throw Error('BULK196 report has wrong source inventory hash');
 const rows=makeIndex(audit,original);
 const native=rows.filter(x=>x.native_coverage==='NATIVE_METHOD_PRESENT'||x.native_coverage==='EXPLICIT_REWRITE_TO_NATIVE').length;
 let http=null;
 if(args.includes('--http-safe')){
  const lg=args.find(x=>x.startsWith('--legacy='))?.slice(9);
  const nx=args.find(x=>x.startsWith('--next='))?.slice(7);
  if(!lg||!nx)throw Error('--http-safe requires --legacy=<local URL> and --next=<local URL>');
  http=await compareSafely(rows,lg,nx);
 } else if(args.some(x=>x.startsWith('--legacy=')||x.startsWith('--next=')))throw Error('HTTP URLs were supplied without --http-safe; refusing requests.');
 const possible501=rows.filter(x=>x.static_evidence.signals.includes('POSSIBLE_501_OR_PLACEHOLDER')).length;
 const possibleProxy=rows.filter(x=>x.static_evidence.signals.includes('POSSIBLE_REMOTE_PROXY')||x.static_evidence.signals.includes('POSSIBLE_LEGACY_BRIDGE')).length;
 const data={version:1,generated_at:new Date().toISOString(),source_inventory_sha256:csvSha,
  counts:{original:516,native,structural_gaps:516-native,behavior_fully_verified_by_this_run:0,possible_placeholder_dependency:possible501,possible_proxy_dependency:possibleProxy},
  http,
  warnings:[
   'Structural matches do not establish Express business parity.',
   'A dynamic proxy or 501 in a shared helper can be flagged conservatively even if not executed.',
   'Only optional curated anonymous GET probes can run; write methods and side-effectful GETs are excluded.',
   'No full parity verdict is asserted for any of the 516 routes.'
  ],rows};
 mkdirSync(OUTDIR,{recursive:true});
 writeFileSync(join(OUTDIR,'bulk199-master-parity.json'),JSON.stringify(data,null,2)+'\n');
 writeFileSync(join(OUTDIR,'bulk199-master-parity.md'),markdown(data));
 console.log(`BULK199 / SourceIndia master inventory: ${native}/516 native method matches; ${516-native} structural gaps.`);
 console.log(`Possible 501/placeholder dependency: ${possible501}; possible proxy dependency: ${possibleProxy}.`);
 console.log(`Fully verified Express behavioral parity by this run: 0/516 (NOT CLAIMED).`);
 console.log(http?`Safe anonymous GET samples: ${http.match} match, ${http.diff} difference, ${http.error} unavailable/error.`:'HTTP mode not requested: 0 requests sent.');
 console.log('Reports: migration/reports/bulk199-master-parity.{json,md}');
 if(http&&(http.diff||http.error))process.exitCode=2;
 return data;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 run().catch(err=>{console.error('BULK199 failed safely: '+String(err?.message||err));process.exitCode=1;});
}
