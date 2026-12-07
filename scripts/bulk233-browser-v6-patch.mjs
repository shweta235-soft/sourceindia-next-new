/** BULK233 V6 browser audit: fix Next.js route groups, document and redirect status checks.
 * Does not alter application source or the established network-write restrictions.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const target='scripts/check-bulk233-admin-browser.mjs';
assert.ok(existsSync(target),'BULK233 V6 SAFE STOP: current browser checker missing');
let source=readFileSync(target,'utf8');
const crlf=source.includes('\r\n');
source=source.replace(/\r\n/g,'\n');
if(source.includes('BULK233_V6_NEXT_ROUTE_GROUPS')) {
  assert.ok(source.includes('adminBrowserRoutePath') && source.includes('documentResponses') && source.includes('Browser route mismatch'),
    'BULK233 V6 SAFE STOP: inconsistent previously-patched checker');
  console.log('BULK233 V6 already installed; browser checker unchanged');
  process.exit(0);
}
const once=(anchor,label)=>{
 const n=source.split(anchor).length-1;
 assert.equal(n,1,'BULK233 V6 SAFE STOP: '+label+' expected once, found '+n);
 return anchor;
};
assert.ok(source.includes('BULK233_V5_CDP_ATTACH_AFTER_PARENT_EXIT'), 'BULK233 V6 SAFE STOP: apply v5 startup fix first');
for(const req of ["cdp.on('Fetch.requestPaused'","'Fetch.failRequest'","'Network.setCookie'","await cdp.call('Page.navigate'","const uniq=", "BULK233 BROWSER:"])
 assert.ok(source.includes(req),'BULK233 V6 SAFE STOP: prior safety/audit requirement missing: '+req);
// Include all Next.js page file extensions, not only TSX.
source=source.replace(once("d.name==='page.tsx'",'Admin page-file extension'),"/^page\\.(tsx|ts|jsx|js)$/.test(d.name)");
const oldInventory="const appDir=resolve('src/app/admin');const candidates=dirs(appDir).map(file=>({file:relative(process.cwd(),file).replace(/\\\\/g,'/'),path:'/admin/'+relative(appDir,resolve(file,'..')).replace(/\\\\/g,'/')}));\nconst pages=candidates.filter(x=>!x.path.includes('[')).map(x=>({...x,path:x.path.replace(/\\/$/,'')}));\nif(existsSync(join(appDir,'page.tsx')))pages.push({file:'src/app/admin/page.tsx',path:'/admin'});\nconst uniq=[...new Map(pages.map(p=>[p.path,p])).values()].sort((a,b)=>a.path.localeCompare(b.path));";
// Inventory anchor also accepts minor formatting variation while enforcing unique occurrence.
const inventoryRegex=/const appDir=resolve\('src\/app\/admin'\);const candidates=dirs\(appDir\)\.map\(file=>\(\{file:relative\(process\.cwd\(\),file\)\.replace\(\/\\\\\/g,'\/'\),path:'\/admin\/'.*?const uniq=\[\.\.\.new Map\(pages\.map\(p=>\[p\.path,p\]\)\)\.values\(\)\]\.sort\(\(a,b\)=>a\.path\.localeCompare\(b\.path\)\);/s;
const matches=[...source.matchAll(new RegExp(inventoryRegex.source,'gs'))];
assert.equal(matches.length,1,'BULK233 V6 SAFE STOP: Admin page inventory anchor missing/ambiguous');
const replacement=`// BULK233_V6_NEXT_ROUTE_GROUPS: (protected) route groups are not URL segments.\nconst appDir=resolve('src/app/admin');\nconst candidates=dirs(appDir).map(file=>({\n file:relative(process.cwd(),file).replace(/\\\\/g,'/'),\n path:adminBrowserRoutePath(file,appDir)\n}));\nconst pages=candidates.filter(p=>p.path!==null);\nconst uniq=[...new Map(pages.map(p=>[p.path,p])).values()].sort((a,b)=>a.path.localeCompare(b.path));`;
source=source.replace(inventoryRegex,replacement);
source="import {adminBrowserRoutePath} from './bulk233-admin-v6-paths.mjs';\n"+source;
// Track the document response and redirect, not just API fetches.
source=source.replace(once("let currentPage='';let responses=[];",'per-page collection'),
  "let currentPage='';let responses=[];let documentResponses=[];");
const oldResponse="cdp.on('Network.responseReceived',p=>{if(relevant(p.response?.url??''))responses.push({url:safeUrl(p.response.url),status:p.response.status,resourceType:p.type})});";
source=source.replace(once(oldResponse,'Network.responseReceived'),
 `cdp.on('Network.responseReceived',p=>{\n  const url=p.response?.url??'';\n  if(p.type==='Document'&&url.startsWith(base.origin+'/'))documentResponses.push({url:safeUrl(url),status:p.response.status});\n  if(relevant(url))responses.push({url:safeUrl(url),status:p.response.status,resourceType:p.type});\n });`);
source=source.replace(once("for(const p of uniq){currentPage=p.path;responses=[];let status='PASS',reason='',found=[];",'page loop state'),
  "for(const p of uniq){currentPage=p.path;responses=[];documentResponses=[];let status='PASS',reason='',found=[];");
source=source.replace(once("try{await cdp.call('Page.navigate',{url:base.origin+p.path});await pause(2700);",'Page.navigate'),
  "try{const navigation=await cdp.call('Page.navigate',{url:base.origin+p.path});await pause(2700);\n   if(navigation?.errorText){status='FAIL';reason='Navigation: '+String(navigation.errorText).slice(0,110);}");
const oldDom="const dom=await js(`(()=>({path:location.pathname,ready:document.readyState,title:document.title,error:((document.body?.innerText||'').match(/Some dashboard counts could not be loaded|Seller Graph: Chart could not be loaded|Buyer Graph: Chart could not be loaded|Members could not be loaded from the SourceIndia API|could not be loaded|Unable to load/ig)||[]).slice(0,8)}))()`);";
const newDom="const dom=await js(`(()=>({path:location.pathname,ready:document.readyState,title:document.title,notFound:/^404\\b|This page could not be found/i.test(document.title||'')||/404: This page could not be found/i.test((document.body?.innerText||'').slice(0,600)),error:((document.body?.innerText||'').match(/Some dashboard counts could not be loaded|Seller Graph: Chart could not be loaded|Buyer Graph: Chart could not be loaded|Members could not be loaded from the SourceIndia API|could not be loaded|Unable to load/ig)||[]).slice(0,8)}))()`);";
source=source.replace(once(oldDom,'DOM smoke evaluation'),newDom);
const oldDecisions="if(dom?.path?.includes('/login')){status='FAIL';reason='Redirected to login';}";
source=source.replace(once(oldDecisions,'login redirect check'),
 `if(dom?.path?.includes('/login') && p.path!=='/admin/login'){status='FAIL';reason='Redirected to login';}\n   else if(dom?.path!==p.path && !(p.path==='/admin' && dom?.path==='/admin/dashboard')){status='FAIL';reason='Browser route mismatch: expected '+p.path+' but loaded '+String(dom?.path??'unknown');}\n   if(dom?.notFound){status='FAIL';reason=(reason?reason+'; ':'')+'404 not-found page rendered';}\n   if(documentResponses.some(r=>Number(r.status)>=400)){status='FAIL';reason=(reason?reason+'; ':'')+'Document HTTP '+documentResponses.map(r=>r.status).join(',');}`);
source=source.replace(once("all.push({file:p.file,path:p.path,state:status,reason,requests:found});",'report append'),
  "all.push({file:p.file,path:p.path,state:status,reason,requests:found,documentStatuses:documentResponses.map(x=>x.status)});");
for(const fragment of ['adminBrowserRoutePath(file,appDir)',"cdp.on('Fetch.requestPaused'","'Fetch.failRequest'","'Network.setCookie'","if(browserState!=='STARTED'||fail||review||all.length!==uniq.length",'Browser route mismatch'])
 assert.ok(source.includes(fragment),'BULK233 V6 SAFE STOP: lost safety or state contract '+fragment);
writeFileSync(target,crlf?source.replace(/\n/g,'\r\n'):source,'utf8');
console.log('BULK233 V6 route groups + document/status verification patched. No src or DB edits.');