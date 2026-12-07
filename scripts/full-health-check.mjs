#!/usr/bin/env node
/**
 * SOURCEINDIA BULK256 — contract-aware read-only GET health check.
 * Designed for the SourceIndia Next.js 16 App Router sources uploaded 2026-12-05.
 * Scans CURRENT checkout; checks static GET endpoints with valid known query shapes.
 * Does not invent entity IDs, broaden an admin cookie, or call write methods.
 *   $env:SI_ADMIN_SESSION = Read-Host 'si_admin_session value'
 *   node scripts/full-health-check.mjs --scope=admin --timeout=20000
 *   Remove-Item Env:SI_ADMIN_SESSION
 * Optional --scope=all|admin|account|public --samples=scripts/health-samples.json
 *          --timeout=20000 --concurrency=1 --summary=true --plan=true
 * SI_USER_BEARER may be supplied for account/seller/buyer routes.
 * Only unexpected failures print, plus optional coverage summary.
 */
import { readdir, readFile } from 'node:fs/promises';
import { resolve, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (key, fallback) => {
  const entry = process.argv.find(x => x.startsWith(`--${key}=`));
  return entry ? entry.slice(key.length + 3) : fallback;
};
const boolArg = (key, fallback=false) => arg(key, String(fallback)) === 'true';
const repo = resolve(arg('repo', fileURLToPath(new URL('..', import.meta.url))));
const scope = arg('scope', 'all');
if (!['all','admin','account','public'].includes(scope)) { console.error('ERROR scope must be all, admin, account or public'); process.exit(2); }
const timeout = Number(arg('timeout', '20000'));
const concurrency = Number(arg('concurrency','1'));
if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 60000 || !Number.isInteger(concurrency) || concurrency < 1 || concurrency > 4) {
  console.error('ERROR timeout must be 1000..60000; concurrency must be 1..4');process.exit(2);
}
const baseText=arg('base','http://localhost:3000');
let base;
try {base=new URL(baseText);} catch {console.error('ERROR invalid base URL');process.exit(2);}
if (base.protocol!=='http:' || !['localhost','127.0.0.1','[::1]'].includes(base.hostname) || base.pathname!=='/' || base.search || base.hash || base.username || base.password) {
  console.error('ERROR --base must be local http://localhost:PORT or http://127.0.0.1:PORT');process.exit(2);
}
const cookie=(process.env.SI_ADMIN_SESSION??'').trim();
const bearer=(process.env.SI_USER_BEARER??'').trim();
if (cookie && (!/^[\x21-\x7e]{1,4096}$/.test(cookie) || /[;\r\n]/.test(cookie))) {console.error('ERROR invalid SI_ADMIN_SESSION value');process.exit(2);}
if (bearer && (!/^[\x21-\x7e]{1,4096}$/.test(bearer) || /[\r\n]/.test(bearer))) {console.error('ERROR invalid SI_USER_BEARER value');process.exit(2);}

const methodRegex=/\bexport\s+(?:async\s+)?function\s+GET\b|\bexport\s+const\s+GET\b|\bexport\s*\{[^}]*\bGET\b[^}]*\}/;
const UNSAFE_GET=[
  /(?:^|\/)(?:sendmail-cron|send-mail|send-email|send-otp|resend-otp|sync|sync-[^/]*|reset|delete|delete-selected|remove|clear|write|create|update|trigger|track-ticket|product-keyword-update)(?:\/|$)/i,
  /^\/v2\/api\/(?:signup|users)\/insert-from-company$/i,
  /^\/v2\/api\/keywords\/all$/i,
];
const isUnsafe=(p,src)=>UNSAFE_GET.some(r=>r.test(p)) || (/legacy GET (?:sends|performs|would modify)|mutates database/i.test(src)&&/(?:cron|sync|email|mail)/i.test(p));
const groupOf=p=>p.startsWith('/admin/')?'admin':/^(?:\/api\/account\/|\/api\/local\/(?:auth|users|companies\/me|products\/me|dashboard|enquiries)|\/v2\/api\/(?:signup|users)\/)/.test(p)?'account':'public';

// Contract-derived safe, read-only query shapes for composite Admin GETs.
// Values inspected against corresponding GET source handlers, not guessed from response status.
const CONTRACTS={
  '/admin/dashboard-native-data':'resource=categories/count',
  '/admin/circular-data':'action=list&page=1&limit=25',
  '/admin/enquiry-data':'action=counts',
  '/admin/mail-history-data':'action=list&page=1&limit=25',
  '/admin/management-data':'kind=roles&action=options',
  '/admin/member-data':'kind=sellers&action=list&variant=all&page=1&limit=10',
  '/admin/menu-data':'kind=front',
  '/admin/report-data':'action=options&source=countries',
  '/admin/submission-data':'kind=contacts&action=list&page=1&limit=25',
  '/admin/support-data':'action=categories',
  '/admin/user-history-data':'action=countries',
  '/admin/user-activity-data':'action=counts',
  '/admin/api/local/sellers':'page=1&limit=10',
  '/admin/api/local/sellers/filtered':'page=1&limit=10',
  '/admin/api/local/sellers/server-side':'page=1&limit=10',
  '/api/local/catalog/taxonomy/search':'q=electronics',
};
// These paths require a real entity ID/slug or special authenticated context.
// They must NOT be called without their required data: those were false failures in BULK255.
const PARAM_REQUIRED=new Set([
 '/admin/api/local/buyers/get-buyer-sourcing-interests',
 '/admin/api/local/newsletter-histories/count',
 '/admin/api/local/sellers/seller-subcategories',
 '/admin/api/local/sellers/seller-subcategories-by-user',
 '/api/local/locations/cities/by-state',
 '/api/local/locations/states/by-country',
 '/api/local/subcategories',
 '/v2/api/categories/item-category', '/v2/api/categories/items','/v2/api/categories/sub-items',
 '/v2/api/dashboard/get-item-subcategory','/v2/api/dashboard/get-itemtype',
 '/v2/api/dashboard/get-products','/v2/api/dashboard/get-seller-company',
 '/v2/api/enquiries/accept','/v2/api/enquiries/all-leads','/v2/api/enquiries/awarded',
 '/v2/api/enquiries/by-user','/v2/api/enquiries/by-enquiry','/v2/api/enquiries/messages',
 '/v2/api/enquiries/lead-count','/v2/api/enquiries/shortlisted',
 '/v2/api/open_enquiries/user-openenquiry','/v2/api/products/all-products',
 '/v2/api/signup/product-category','/v2/api/users/product-category',
]);
// The Admin cookie is deliberately path=/admin. These native /v2 routes require Admin
// credentials and cannot be probed using that scoped cookie.
const ADMIN_ONLY_V2=[
 /^\/v2\/api\/buyers(?:\/|$)/,
 /^\/v2\/api\/sellers\/(?:count|chart|filtered|server-side|trends|with-messages|designations|seller-categories|seller-subcategories|seller-subcategories-by-user|nature_business|get-email-template)(?:\/|$)/,
 /^\/v2\/api\/sub_admin(?:\/|$)/,
 /^\/v2\/api\/signup\/(?:all|all_users|count|server-side)(?:\/|$)/,
 /^\/v2\/api\/users\/(?:all|all_users|count|server-side)(?:\/|$)/,
 /^\/v2\/api\/(?:tickets|newsletter_histories|category_conflict_logs)(?:\/|$)/,
 /^\/v2\/api\/settings\/site$/,
 /^\/v2\/api\/buyerenquiry\/admin(?:-list)?$/,
];
const isAdminOnlyV2=p=>ADMIN_ONLY_V2.some(r=>r.test(p));
const authLikely=p=>p.startsWith('/api/account/') ||
  /^\/api\/local\/(?:auth\/session|users\/me|companies\/me|products\/me|dashboard\/|enquiries\/)/.test(p) ||
  /^\/v2\/api\/(?:signup\/profile|signup\/profile-designations|users\/profile|sellers\/me\/|buyerenquiry\/user|dashboard\/get-buyer-interest|open_enquiries\/openenquiry-entry)(?:\/|$)/.test(p);
const validPath=x=>typeof x==='string'&&x.startsWith('/')&&!x.startsWith('//')&&!/[#\\\r\n]/.test(x)&&!x.includes('://');
let samples={};
const file=arg('samples','');
if (file) {
  const full=resolve(repo,file);
  if (full!==repo&&!full.startsWith(repo+sep)) {console.error('ERROR samples file outside project');process.exit(2);}
  try{samples=JSON.parse(await readFile(full,'utf8'));}catch(e){console.error('ERROR samples: '+String(e?.message??e));process.exit(2);}
  if(!samples||Array.isArray(samples)||typeof samples!=='object'){console.error('ERROR samples must be object');process.exit(2);}
}
const routes=[];
async function scan(dir){
 let entries;
 try{entries=await readdir(dir,{withFileTypes:true});}catch(e){if(e?.code==='ENOENT')return;throw e;}
 for(const item of entries){
  if(item.isSymbolicLink())continue;
  const full=join(dir,item.name);
  if(item.isDirectory()){await scan(full);continue;}
  if(!item.isFile()||!/^route\.(?:ts|tsx|js|mjs)$/.test(item.name))continue;
  const src=await readFile(full,'utf8');
  if(!methodRegex.test(src))continue;
  const segments=relative(join(repo,'src','app'),dir).split(sep).filter(x=>x&&!(x.startsWith('(')&&x.endsWith(')')));
  const p='/'+segments.join('/');
  if(scope!=='all'&&groupOf(p)!==scope)continue;
  routes.push({path:p,dynamic:segments.some(x=>/^\[.*\]$/.test(x)),unsafe:isUnsafe(p,src)});
 }
}
try{await scan(join(repo,'src','app'));}catch(e){console.error('ERROR scan '+String(e?.message??e));process.exit(2);}
if(!routes.length){console.error('ERROR no GET routes found');process.exit(2);}
routes.sort((a,b)=>a.path.localeCompare(b.path));
const skipped={dynamic:0,unsafe:0,params:0,auth:0};
const tasks=[];
for(const route of routes){
 const p=route.path;
 if(route.unsafe){skipped.unsafe++;continue;}
 // User supplied per-route sample takes precedence. Samples for parameter-only
 // routes must be explicit to prevent false 400/404 errors.
 let path=Object.hasOwn(samples,p)?samples[p]:null;
 if(route.dynamic){
  if(!validPath(path)){skipped.dynamic++;continue;}
  const regex=p.split('/').map(s=>/^\[.*\]$/.test(s)?'[^/]+':s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('/');
  if(!new RegExp(`^${regex}(?:\\?.*)?$`).test(path)){console.error('ERROR sample does not match route '+p);process.exit(2);}
 }else if(path!==null){
  if(!validPath(path)||path.split('?')[0]!==p){console.error('ERROR invalid sample '+p);process.exit(2);}
 }else{
  if(PARAM_REQUIRED.has(p)){skipped.params++;continue;}
  path=p+(CONTRACTS[p]?'?'+CONTRACTS[p]:'');
 }
 if(isAdminOnlyV2(p) && !Object.hasOwn(samples,p)){skipped.auth++;continue;}
 if(authLikely(p) && !bearer){skipped.auth++;continue;}
 if(p.startsWith('/admin/')&&!cookie){skipped.auth++;continue;}
 tasks.push({path,template:p,auth:p.startsWith('/admin/')?'admin':bearer?'user':'none'});
}
if(boolArg('plan')){
 for(const task of tasks)console.log(`PLAN\t${task.path}`);
 console.log(`SUMMARY planned=${tasks.length} skipped_params=${skipped.params} skipped_auth=${skipped.auth} skipped_dynamic=${skipped.dynamic} skipped_unsafe=${skipped.unsafe}`);
 process.exit(0);
}
let cursor=0,passed=0,failed=0,skippedServerAuth=0;
const errors=[];
async function worker(){
 while(cursor<tasks.length){
  const task=tasks[cursor++];
  const headers={accept:'application/json, text/plain;q=0.8, */*;q=0.1','cache-control':'no-cache'};
  if(task.auth==='admin')headers.cookie='si_admin_session='+cookie;
  if(task.auth==='user')headers.authorization='Bearer '+bearer;
  try{
   const url=new URL(task.path,base);
   if(url.origin!==base.origin){errors.push(`ERROR\t${task.path}`);failed++;continue;}
   const res=await fetch(url,{method:'GET',headers,signal:AbortSignal.timeout(timeout),redirect:'manual'});
   await res.body?.cancel().catch(()=>{});
   if(res.status===401 && task.auth==='none') {skippedServerAuth++;continue;}
   if(res.status>=300){failed++;errors.push(`${res.status}\t${task.path}`);}else passed++;
  }catch(e){
   failed++;
   errors.push(`${e?.name==='TimeoutError'||e?.name==='AbortError'?'TIMEOUT':'NETWORK'}\t${task.path}`);
  }
 }
}
await Promise.all(Array.from({length:Math.min(concurrency,tasks.length)},worker));
for(const item of errors)console.log(item);
if(boolArg('summary',false))console.log(`SUMMARY checked=${tasks.length} passed=${passed} unexpected_failures=${failed} skipped_auth=${skipped.auth+skippedServerAuth} skipped_params=${skipped.params} skipped_dynamic=${skipped.dynamic} skipped_unsafe=${skipped.unsafe} get_routes=${routes.length}`);
process.exitCode=failed?1:0;
