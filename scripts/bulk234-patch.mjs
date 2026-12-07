/** BULK234 patcher, fails closed on unknown source, preserves CRLF and rolls back source on test failure. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const changes=[];
const replacements=new Map();
const dashboard='src/app/admin/(protected)/dashboard/page.tsx';
const graphs='src/components/admin/DashboardStockCharts.tsx';
const member='src/lib/adminMembers.ts';
const sellers='src/app/admin/(protected)/sellers/page.tsx';
const inactive='src/app/admin/(protected)/inactive_sellers/page.tsx';
const memberAdapter='src/app/admin/member-data/route.ts';
const login='src/app/api/admin-session/route.ts';
const native='src/lib/localBulk224NativeAdminGet.ts';
const proxy='src/proxy.ts';
function requireFile(p){if(!existsSync(p))throw Error('BULK234 SAFE STOP: missing '+p);return readFileSync(p,'utf8');}
function check(condition,label){if(!condition)throw Error('BULK234 SAFE STOP: '+label);}
function replaceOne(source,needle,replacement,label){
  const number=source.split(needle).length-1;
  check(number===1,`${label}: found ${number} anchors, expected 1`);
  return source.replace(needle,replacement);
}
function update(p,fn,marker){
  const original=requireFile(p);
  if(original.includes(marker))return;
  const crlf=original.includes('\r\n');
  const normalized=original.replace(/\r\n/g,'\n');
  const updated=fn(normalized);
  check(updated!==normalized && updated.includes(marker),'missing patch marker in '+p);
  replacements.set(p,crlf?updated.replace(/\n/g,'\r\n'):updated);
  changes.push([p,original]);
}
try{
 const sess=requireFile(login);
 check(/path:\s*["']\/admin["']/.test(sess),'Admin cookie is no longer Path=/admin; review threat model');
 const main=requireFile(dashboard);
 const stock=requireFile(graphs);
 check(main.includes('"use client"')&&stock.includes('"use client"'),'Dashboard is no longer client-side');
 check(main.includes('sellers/count')&&main.includes('buyers/count')&&main.includes('enquiries/count'),'Dashboard count contracts changed');
 check(stock.includes('sellers/chart')&&stock.includes('buyers/chart')&&stock.includes('enquiries/chart'),'Dashboard chart contracts changed');
 check(requireFile(sellers).includes('kind="sellers" variant="all"'),'Sellers page contract changed');
 check(requireFile(inactive).includes('kind="sellers" variant="inactive"'),'Inactive Sellers page contract changed');
 const md=requireFile(memberAdapter);
 check(md.includes('readAdminSession(')&&md.includes('nativeAdminGet('),'Signed native member adapter missing');
 check(requireFile(native).includes('readAdminSession('),'Native admin dispatcher signed guard missing');
 check(requireFile('src/lib/api.ts').includes('nativeApiPath = "/v2/api"'),'Browser native API base changed');
 const importLine='import { apiFetch } from "@/lib/api";';
 const replacement='import { adminDashboardFetch as apiFetch } from "@/lib/adminDashboardFetch"; // BULK234_COOKIE_SCOPED_ADMIN_GATEWAY';
 update(dashboard,s=>replaceOne(s,importLine,replacement,'dashboard apiFetch import'),'BULK234_COOKIE_SCOPED_ADMIN_GATEWAY');
 update(graphs,s=>replaceOne(s,importLine,replacement,'chart apiFetch import'),'BULK234_COOKIE_SCOPED_ADMIN_GATEWAY');
 update(proxy,s=>{
   const old='if (pathname === "/admin/session-status"';
   const now='if (pathname === "/admin/dashboard-native-data" /* BULK234_PROXY_JSON_401 */ || pathname === "/admin/session-status"';
   return replaceOne(s,old,now,'proxy dashboard JSON auth exception');
 },'BULK234_PROXY_JSON_401');
 update(member,s=>{
   const old='fetch(`/admin/member-data?${params}`, { cache: "no-store", signal })';
   const now='fetch(`/admin/member-data?${params}`, { cache: "no-store", credentials: "same-origin", signal }) /* BULK234_MEMBER_COOKIE_SCOPE */';
   return replaceOne(s,old,now,'member same-origin credentials');
 },'BULK234_MEMBER_COOKIE_SCOPE');
 for(const [p,c] of replacements)writeFileSync(p,c,'utf8');
 const result=spawnSync(process.execPath,['--test','scripts/bulk234-contract.test.mjs'],{encoding:'utf8',timeout:60000});
 if(result.stdout)process.stdout.write(result.stdout);
 if(result.stderr)process.stderr.write(result.stderr);
 check(result.status===0,'contract tests failed, sources restored');
 console.log('BULK234 PATCH: '+replacements.size+' source files updated; cookie path /admin preserved');
}catch(error){
 for(const [p,old] of changes)if(replacements.has(p)){try{writeFileSync(p,old,'utf8')}catch{}}
 console.error(error instanceof Error?error.message:String(error));
 process.exitCode=1;
}