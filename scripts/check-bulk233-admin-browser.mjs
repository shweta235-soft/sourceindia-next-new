import {adminBrowserRoutePath} from './bulk233-admin-v6-paths.mjs';
import {createServer} from 'node:net';
/** BULK233: automatically navigate every static src/app/admin page with ephemeral signed Admin cookie.
 * Network request interception blocks all non-GET, and all non-loopback URLs. No DB writes intended.
 * DOM/API statuses and file/line paths only; no user rows, cookies, or response bodies logged.
 * Filter/modal request *inventory* comes from static source scan; this runner tests page load only.
 */
import {spawn,spawnSync} from 'node:child_process';
import {existsSync,readFileSync,mkdtempSync,rmSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,relative,resolve} from 'node:path';
const origin=process.env.BULK233_NEXT_URL??'http://127.0.0.1:3000';
const base=new URL(origin);if(base.protocol!=='http:'||!['localhost','127.0.0.1','[::1]'].includes(base.hostname)||base.pathname!=='/'||base.search||base.hash)throw Error('Only local HTTP origin permitted');
const raw=String(process.env.BULK233_ADMIN_COOKIE??'').trim();const cookie=raw.startsWith('si_admin_session=')?raw.slice(17):raw;
if(!/^[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}$/.test(cookie))throw Error('Valid signed Admin cookie required locally');
const dirs=p=>{let a=[];if(!existsSync(p))return a;for(const d of readdirSync(p,{withFileTypes:true})){if(d.isDirectory())a.push(...dirs(join(p,d.name)));else if(d.isFile()&&/^page\.(tsx|ts|jsx|js)$/.test(d.name))a.push(join(p,d.name));}return a;};
// BULK233_V6_NEXT_ROUTE_GROUPS: (protected) route groups are not URL segments.
const appDir=resolve('src/app/admin');
const candidates=dirs(appDir).map(file=>({
 file:relative(process.cwd(),file).replace(/\\/g,'/'),
 path:adminBrowserRoutePath(file,appDir)
}));
const pages=candidates.filter(p=>p.path!==null);
const uniq=[...new Map(pages.map(p=>[p.path,p])).values()].sort((a,b)=>a.path.localeCompare(b.path));
const browserCandidates=()=>{
 const e=process.env;
 const names=[
  e.BULK233_BROWSER_PATH,
  join(e['ProgramFiles(x86)']||'C:\\Program Files (x86)','Microsoft/Edge/Application/msedge.exe'),
  join(e.ProgramFiles||'C:\\Program Files','Microsoft/Edge/Application/msedge.exe'),
  join(e.LOCALAPPDATA||'','Microsoft/Edge/Application/msedge.exe'),
  join(e.ProgramFiles||'C:\\Program Files','Google/Chrome/Application/chrome.exe'),
  join(e['ProgramFiles(x86)']||'C:\\Program Files (x86)','Google/Chrome/Application/chrome.exe'),
  join(e.LOCALAPPDATA||'','Google/Chrome/Application/chrome.exe')
 ];
 return [...new Set(names.filter(Boolean))].filter(p=>existsSync(p));
};
const browserName=p=>p.split(/[\\/]/).at(-1)||'browser';
const browserLaunchHint=(stderr='')=>{
 const t=stderr.toLowerCase();
 if(/policy|managed|administrator/.test(t))return 'browser policy may prevent headless automation';
 if(/sandbox/.test(t))return 'browser sandbox initialization failed';
 if(/profile|user.data|process.singleton/.test(t))return 'temporary browser profile startup failed';
 if(/failed to (start|launch)|cannot open|not found|missing/.test(t))return 'browser startup failed (see local browser policy/install)';
 return stderr.trim()?'browser exited during startup (see local Windows Event Viewer / browser policy)':'browser exited with no startup diagnostics';
};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let child,profile,cdp;const all=[],blocked=[];let currentPage='';let responses=[];let documentResponses=[];
function reportError(e){return e instanceof Error?e.message:'Unknown error'}
async function connect(wsUrl){const ws=new WebSocket(wsUrl),pend=new Map(),subs=new Map();let id=0;
 await new Promise((ok,fail)=>{let t=setTimeout(()=>fail(Error('CDP timeout')),8000);ws.onopen=()=>{clearTimeout(t);ok()};ws.onerror=()=>{clearTimeout(t);fail(Error('CDP WebSocket error'))}});
 ws.onmessage=event=>{let data;try{data=JSON.parse(event.data.toString())}catch{return};if(data.id){const p=pend.get(data.id);if(!p)return;clearTimeout(p.t);pend.delete(data.id);data.error?p.fail(Error(data.error.message)):p.ok(data.result);}else if(data.method){for(const f of subs.get(data.method)||[])Promise.resolve().then(()=>f(data.params)).catch(()=>{})}};
 return {on(name,fn){subs.set(name,[...(subs.get(name)||[]),fn])},call(method,params={}){return new Promise((ok,fail)=>{const n=++id;const t=setTimeout(()=>{pend.delete(n);fail(Error('CDP '+method+' timed out'))},15000);pend.set(n,{ok,fail,t});ws.send(JSON.stringify({id:n,method,params}))})},close(){ws.close()}};
}
function safeUrl(u){try{const x=new URL(u);if(x.origin!==base.origin)return 'EXTERNAL_BLOCKED';for(const key of [...x.searchParams.keys()])if(/email|token|secret|auth|key|password|code|session|phone|(?:^|_)id$|enquiry_number/i.test(key))x.searchParams.set(key,'REDACTED');return x.pathname.replace(/\/\d+(?=\/|$)/g,'/:id')+(x.search||'')}catch{return 'MALFORMED'}}
function relevant(url){try{const u=new URL(url);return u.origin===base.origin&&(/\/admin\/(?:api\/local\/|[^/]+-data\b)/.test(u.pathname)||u.pathname.startsWith('/v2/api/'))}catch{return false}}
async function js(expr){const result=await cdp.call('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});return result.result?.value??null;}
async function main(){let browserState='NO_BROWSER';try{
 // Try both installed browsers and supported headless modes. Never bypass the browser sandbox.
 const candidates=browserCandidates();if(!candidates.length)throw Error('Installed Edge/Chrome not found; set BULK233_BROWSER_PATH to its executable');
 // BULK233_V5_CDP_ATTACH_AFTER_PARENT_EXIT
 // Windows Edge/Chrome launchers may exit with status 0 while a child process is still
 // creating DevTools. Do not interpret parent exit 0 as a launch failure.
 const freeDebugPort=async()=>new Promise((ok,fail)=>{
  const server=createServer();server.once('error',fail);
  server.listen(0,'127.0.0.1',()=>{
   const address=server.address();
   server.close(err=>err?fail(err):ok(address.port));
  });
 });
 const attempted=[];let port=0;
 for(const binary of candidates){
  if(port)break;
  for(const mode of ['--headless=new','--headless']){
   let stderr='',spawnFailure='';
   profile=mkdtempSync(join(tmpdir(),'bulk233-admin-'));
   const requestedPort=await freeDebugPort();
   const flags=[mode,'--disable-gpu','--disable-extensions','--disable-background-networking','--no-first-run','--no-default-browser-check',
    '--remote-debugging-address=127.0.0.1','--remote-allow-origins=*','--remote-debugging-port='+requestedPort,
    '--user-data-dir='+profile,'--window-size=1440,900','about:blank'];
   child=spawn(binary,flags,{stdio:['ignore','ignore','pipe'],windowsHide:true});
   child.on('error',e=>{spawnFailure=String(e?.code||'startup error')});
   child.stderr?.on('data',buf=>{stderr=(stderr+String(buf)).slice(-3200)});
   let lastDiagnostic='CDP endpoint not ready';
   for(let n=0;n<112;n++){
    if(spawnFailure)break;
    // Probe both the requested explicit port and any port written to the isolated profile.
    const possiblePorts=[requestedPort];
    const portFile=join(profile,'DevToolsActivePort');
    if(existsSync(portFile))try{
      const p=Number(readFileSync(portFile,'utf8').split(/\r?\n/)[0]);
      if(Number.isInteger(p)&&p>0&&p<65536&&p!==requestedPort)possiblePorts.push(p);
    }catch{}
    for(const candidatePort of possiblePorts){
     try{
      const response=await fetch('http://127.0.0.1:'+candidatePort+'/json/version',{signal:AbortSignal.timeout(450)});
      if(!response.ok)continue;
      const info=await response.json();
      if(typeof info.Browser==='string'&&typeof info.webSocketDebuggerUrl==='string'){
       port=candidatePort;break;
      }
     }catch(e){lastDiagnostic=String(e?.cause?.code||e?.code||e?.name||'CDP endpoint not ready')}
    }
    if(port)break;
    // Some Windows browser launchers exit 0 and detach the real browser process.
    // Keep polling for a bounded period instead of failing immediately.
    if(child.exitCode!==null&&child.exitCode!==0&&n>=3)break;
    await pause(125);
   }
   if(port){console.log('BULK233 browser launched: '+browserName(binary)+' ('+mode+', localhost CDP ready)');break;}
   const exit=child.exitCode===null?'not running/unknown':String(child.exitCode);
   const reason=spawnFailure||browserLaunchHint(stderr);
   attempted.push(browserName(binary)+' '+mode+': parentExit='+exit+', CDP='+lastDiagnostic+', '+reason);
   try{child.kill()}catch{}
   if(process.platform==='win32'&&child.pid)spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',timeout:4000});
   try{rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100})}catch{}
   child=undefined;profile=undefined;
  }
 }
 if(!port)throw Error('Edge/Chrome local DevTools startup failed: '+attempted.join(' | '));
 const tabs=await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());const tab=tabs.find(x=>x.type==='page');if(!tab)throw Error('No page target');cdp=await connect(tab.webSocketDebuggerUrl);
 await cdp.call('Page.enable');await cdp.call('Runtime.enable');await cdp.call('Network.enable');
 // Ensure no non-read HTTP action or remote network can be triggered by loading a page.
 cdp.on('Fetch.requestPaused',async p=>{const url=p.request?.url??'',method=p.request?.method??'';if(!['GET','HEAD','OPTIONS'].includes(method.toUpperCase())||!url.startsWith(base.origin+'/')){
  blocked.push({page:currentPage,method:method.toUpperCase(),url:safeUrl(url)});await cdp.call('Fetch.failRequest',{requestId:p.requestId,errorReason:'BlockedByClient'}).catch(()=>{});
 }else await cdp.call('Fetch.continueRequest',{requestId:p.requestId}).catch(()=>{});});
 cdp.on('Network.responseReceived',p=>{
  const url=p.response?.url??'';
  if(p.type==='Document'&&url.startsWith(base.origin+'/'))documentResponses.push({url:safeUrl(url),status:p.response.status});
  if(relevant(url))responses.push({url:safeUrl(url),status:p.response.status,resourceType:p.type});
 });
 await cdp.call('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
 await cdp.call('Network.setCookie',{name:'si_admin_session',value:cookie,url:base.origin,httpOnly:true,sameSite:'Lax'});
 browserState='STARTED';const errs=/Some dashboard counts could not be loaded|Seller Graph:\s*Chart could not be loaded|Buyer Graph:\s*Chart could not be loaded|Members could not be loaded from the SourceIndia API|could not be loaded|Unable to load/i;
 for(const p of uniq){currentPage=p.path;responses=[];documentResponses=[];let status='PASS',reason='',found=[];
  try{const navigation=await cdp.call('Page.navigate',{url:base.origin+p.path});await pause(2700);
   if(navigation?.errorText){status='FAIL';reason='Navigation: '+String(navigation.errorText).slice(0,110);}
   const dom=await js(`(()=>({path:location.pathname,ready:document.readyState,title:document.title,notFound:/^404\b|This page could not be found/i.test(document.title||'')||/404: This page could not be found/i.test((document.body?.innerText||'').slice(0,600)),error:((document.body?.innerText||'').match(/Some dashboard counts could not be loaded|Seller Graph: Chart could not be loaded|Buyer Graph: Chart could not be loaded|Members could not be loaded from the SourceIndia API|could not be loaded|Unable to load/ig)||[]).slice(0,8)}))()`);
   if(dom?.path?.includes('/login') && p.path!=='/admin/login'){status='FAIL';reason='Redirected to login';}
   else if(dom?.path!==p.path && !(p.path==='/admin' && dom?.path==='/admin/dashboard')){status='FAIL';reason='Browser route mismatch: expected '+p.path+' but loaded '+String(dom?.path??'unknown');}
   if(dom?.notFound){status='FAIL';reason=(reason?reason+'; ':'')+'404 not-found page rendered';}
   if(documentResponses.some(r=>Number(r.status)>=400)){status='FAIL';reason=(reason?reason+'; ':'')+'Document HTTP '+documentResponses.map(r=>r.status).join(',');}
   if(dom?.error?.length){status='FAIL';reason='Visible error: '+dom.error.join('; ').slice(0,170)}
   if(!responses.length&&status==='PASS'){status='REVIEW';reason='No native Admin API GET observed on initial page load';}
   if(responses.some(r=>Number(r.status)>=400)){status='FAIL';reason=(reason?reason+'; ':'')+'Failing API statuses: '+responses.filter(r=>r.status>=400).map(r=>r.status+' '+r.url).slice(0,8).join(', ')}
   found=responses;
  }catch(e){status='FAIL';reason=reportError(e)}
  all.push({file:p.file,path:p.path,state:status,reason,requests:found,documentStatuses:documentResponses.map(x=>x.status)});console.log(`${status} ${p.path}: nativeRequests=${found.length}${reason?' '+reason:''}`);
 }
 }catch(e){browserState='FAILED';console.log('BULK233 browser SKIP/FAIL: '+reportError(e))}
 finally{if(cdp){try{await cdp.call('Browser.close')}catch{}try{cdp.close()}catch{}}if(child){try{child.kill()}catch{}if(process.platform==='win32'&&child.pid)spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',timeout:4000})}if(profile)try{rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:200})}catch{}
  const fail=all.filter(r=>r.state==='FAIL').length;const pass=all.filter(r=>r.state==='PASS').length;const review=all.filter(r=>r.state==='REVIEW').length;
  const outDir='migration/reports';mkdirSync(outDir,{recursive:true});
  const failingCalls=[...new Map(all.flatMap(p=>p.requests.filter(r=>Number(r.status)>=400).map(r=>[p.path+' | '+r.url,{page:p.path,url:r.url,status:r.status}]))).values()];
  const runtimeFixBatches=[];for(let i=0;i<failingCalls.length;i+=12)runtimeFixBatches.push({name:'BULK'+(234+runtimeFixBatches.length),calls:failingCalls.slice(i,i+12)});
  const summary={browserState,staticPages:uniq.length,visited:all.length,pass,fail,review,blockedRequests:blocked.length,results:all,runtimeFixBatches,blockedMethods:blocked.map(x=>x.method),
   limitations:['Dynamic [id] routes need known safe IDs','No filter or modal buttons clicked, because writes may be triggered','External requests and all POST/PUT/PATCH/DELETE were blocked','Full API parity requires role-scoped tests']};
  writeFileSync(join(outDir,'bulk233-admin-browser-live.json'),JSON.stringify(summary,null,2)+'\n');
  const markdown=['# BULK233 Admin browser page-load audit','',`Browser ${browserState}; pages=${uniq.length} visited=${all.length} PASS=${pass} FAIL=${fail} REVIEW=${review}; blocked requests=${blocked.length}`,'',
    ...all.map(x=>'- '+x.state+' `'+x.path+'` ('+x.file+'): '+x.requests.length+' native requests'+(x.reason?' — '+x.reason:'')),
    '','## Remaining runtime fixes grouped (12 maximum each)',
    ...runtimeFixBatches.flatMap(b=>['### '+b.name,...b.calls.map(x=>'- HTTP '+x.status+': `'+x.url+'` on `'+x.page+'`')]),
    '',...summary.limitations.map(x=>'- '+x),''].join('\n');
  writeFileSync(join(outDir,'bulk233-admin-browser-live.md'),markdown);
  console.log(`BULK233 BROWSER: VISITED=${all.length}/${uniq.length} PASS=${pass} FAIL=${fail} REVIEW=${review} BLOCKED_WRITES=${blocked.length}`);console.log('Report: migration/reports/bulk233-admin-browser-live.{json,md}');
  if(browserState!=='STARTED'||fail||review||all.length!==uniq.length)process.exitCode=1;
 }
}
await main();