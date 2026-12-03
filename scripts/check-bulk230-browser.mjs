/** BULK230 real Edge/Chrome headless DOM acceptance; only public pages and GET requests. */
import {spawn,spawnSync} from 'node:child_process';
import {existsSync,readFileSync,mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {PAGES,BRIDGE_PROBE,FILTER_INPUTS,parseApi,validateSnapshot,evaluatePageSnapshot,ERROR_PATTERNS} from './bulk230-utils.mjs';
const origin=(process.env.BULK230_NEXT_ORIGIN||'http://127.0.0.1:3000').replace(/\/+$/,'');
const delay=ms=>new Promise(ok=>setTimeout(ok,ms));
const results=[];let browser=null,profile=null,cdp=null;
const log=(state,name,detail='')=>{results.push({state,name,detail});console.log(`${state} ${name}${detail?': '+detail:''}`)};
function browserBinary(){
 const env=process.env;
 const paths=[env.BULK230_BROWSER_PATH,
  join(env['ProgramFiles(x86)']||'C:\\Program Files (x86)','Microsoft','Edge','Application','msedge.exe'),
  join(env.ProgramFiles||'C:\\Program Files','Microsoft','Edge','Application','msedge.exe'),
  join(env.ProgramFiles||'C:\\Program Files','Google','Chrome','Application','chrome.exe'),
  join(env.LOCALAPPDATA||'', 'Google','Chrome','Application','chrome.exe')].filter(Boolean);
 return paths.find(p=>existsSync(p))||null;
}
async function browserLaunch(){
 const binary=browserBinary();if(!binary)throw Error('Edge/Chrome not found. Set BULK230_BROWSER_PATH to browser executable.');
 profile=mkdtempSync(join(tmpdir(),'bulk230-public-'));
 browser=spawn(binary,['--headless=new','--disable-gpu','--disable-extensions','--disable-background-networking','--no-first-run','--no-default-browser-check','--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1440,900','about:blank'],{stdio:'ignore'});
 const active=join(profile,'DevToolsActivePort');let port=0;
 for(let i=0;i<120;i++){
  if(existsSync(active)){const raw=readFileSync(active,'utf8').trim().split(/\r?\n/);port=Number(raw[0]);if(Number.isInteger(port)&&port>0)break}
  if(browser.exitCode!==null)throw Error('Browser exited during startup.');await delay(100);
 }
 if(!port)throw Error('Browser DevToolsActivePort not created (Edge policy or startup failure).');
 const tabs=await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());
 const tab=tabs.find(x=>x.type==='page');if(!tab?.webSocketDebuggerUrl)throw Error('No browser page target found');
 cdp=await connectCDP(tab.webSocketDebuggerUrl);
 await cdp.call('Page.enable');await cdp.call('Runtime.enable');
 return binary;
}
async function connectCDP(url){
 const ws=new WebSocket(url);let id=0;const pending=new Map();
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('CDP connect timeout')),6000);ws.onopen=()=>{clearTimeout(timer);resolve()};ws.onerror=()=>{clearTimeout(timer);reject(Error('CDP WebSocket connection failed'))}});
 ws.onmessage=event=>{let result;try{result=JSON.parse(event.data.toString())}catch{return};if(!result.id)return;const p=pending.get(result.id);if(!p)return;pending.delete(result.id);clearTimeout(p.timer);result.error?p.reject(Error(result.error.message)):p.resolve(result.result)};
 ws.onclose=()=>{for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('Browser disconnected'))}pending.clear()};
 return {call(method,params={}){return new Promise((resolve,reject)=>{const num=++id;const timer=setTimeout(()=>{pending.delete(num);reject(Error(`CDP ${method} timeout`))},14000);pending.set(num,{timer,resolve,reject});ws.send(JSON.stringify({id:num,method,params}))})},close(){ws.close()}};
}
async function js(expression){
 const response=await cdp.call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(response.exceptionDetails)throw Error(response.exceptionDetails.text||'Browser script error');
 return response.result?.value;
}
async function waitUntil(fn,ms=20000){
 const end=Date.now()+ms;let last=null;
 while(Date.now()<end){try{const value=await fn();if(value)return value}catch(e){last=e};await delay(230)}
 throw Error('Browser wait timed out'+(last?': '+last.message:''));
}
const snapshot=()=>js(`(${evaluatePageSnapshot.toString()})()`);
async function http(path){
 const resp=await fetch(origin+path,{method:'GET',headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
 const body=await resp.json().catch(()=>null);if(resp.status!==200)throw Error(`Native GET ${path}: HTTP ${resp.status}`);return body;
}
async function nav(p){
 await cdp.call('Page.navigate',{url:origin+p.path});
 return waitUntil(async()=>{
  const s=await snapshot();if(!s||s.path!==p.path||s.ready!=='complete')return false;
  if(s.alerts?.some(text=>ERROR_PATTERNS.some(r=>r.test(text))))throw Error(`Page data error: ${s.alerts.join(' ').slice(0,100)}`);
  const loaded=p.kind==='categories'?s.categories>0:s.cards>0;
  if(!loaded)return false;
  return s;
 },24000);
}
async function clickExpr(expression){const ok=await js(expression);if(ok!==true)throw Error('Browser element not found/clickable');}
async function verifyListToggle(p){
 if(p.kind==='categories')return;
 await clickExpr(`(()=>{const b=Array.from(document.querySelectorAll('button')).find(b=>(b.textContent||'').includes('List View'));if(!b)return false;b.click();return true})()`);
 await waitUntil(async()=>await js(`(()=>!!document.querySelector('article.comapnycardlogo.flex-row')&&Array.from(document.querySelectorAll('button')).some(b=>(b.textContent||'').includes('List View')&&b.getAttribute('aria-pressed')==='true'))()`),7000);
 log('PASS',p.path+' list/grid toggle','list view rendered');
 await clickExpr(`(()=>{const b=Array.from(document.querySelectorAll('button')).find(b=>(b.textContent||'').includes('Grid View'));if(!b)return false;b.click();return true})()`);
}
async function verifySort(){
 const kind='seller';const p=PAGES.find(x=>x.kind===kind);
 await cdp.call('Page.navigate',{url:origin+p.path});await nav(p);
 await clickExpr(`(()=>{const i=document.querySelector('input[name="companySort"][value="a_to_z"]');if(!i)return false;i.click();return true})()`);
 await waitUntil(async()=>{
  const s=await snapshot();return s.resources.some(x=>x.includes('/products/companies?')&&new URL(x).searchParams.get('sort_by')==='a_to_z')?s:false;
 },12000);
 const s=await snapshot();if(s.alerts.length)throw Error(s.alerts.join(' '));
 log('PASS','company-list A–Z sort','native sort query observed');
}
async function verifyFilter(p){
 const selector=FILTER_INPUTS[p.kind];if(!selector)return;
 const s=await waitUntil(async()=>{const d=await snapshot();return (p.kind==='buyer'?d.filterBuyer:d.filterTrading)>0?d:false},6000).catch(()=>null);
 const present=s&&(p.kind==='buyer'?s.filterBuyer:s.filterTrading);
 if(!present){log('SKIP',p.path+' dependent filter','no selectable dropdown options rendered');return}
 const field=p.kind==='buyer'?'item_category':'interest_sub_categories';
 await clickExpr(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)return false;el.click();return true})()`);
 const matching=await waitUntil(async()=>{
  const d=await snapshot();if(d.alerts.length)throw Error(d.alerts.join(' '));
  const urls=d.resources.filter(x=>x.includes('/products/companies?')&&new URL(x).searchParams.has(field));
  return urls.length?urls.at(-1):false;
 },18000);
 const parsed=new URL(matching);const id=parsed.searchParams.get(field);
 if(!/^\d+(?:,\d+)*$/.test(id||''))throw Error(`Native filtered request has invalid ${field} ID`);
 const api=parseApi(p.kind,await http(parsed.pathname+parsed.search));
 const settled=await waitUntil(async()=>{const d=await snapshot();return !d.loading&&d.total===api.total?d:false},18000);
 if(settled.alerts.length)throw Error('Filter triggered page error');
 log('PASS',p.path+' '+field,`filtered request sent, UI/API total=${api.total}`);
}
async function verifyPagination(p){
 if(p.kind==='categories')return;
 const before=await snapshot();if(before.total<=12){log('SKIP',p.path+' load-more',`total=${before.total}`);return}
 await js(`(()=>{const node=document.querySelector('[aria-hidden="true"].py-2');if(node){node.scrollIntoView();return true}window.scrollTo(0,document.body.scrollHeight);return true})()`);
 const after=await waitUntil(async()=>{const s=await snapshot();return s.cards>12?s:false},12000).catch(()=>null);
 if(!after)throw Error(`Second page did not render after scrolling, first page cards=${before.cards}, total=${before.total}`);
 if(after.cards>after.total)throw Error('Scrolled cards exceed native total');
 log('PASS',p.path+' load-more',`rendered cards=${after.cards}, total=${after.total}`);
}
async function main(){
 try{
  const browserName=await browserLaunch();console.log('BULK230 HEADLESS browser: '+browserName);
  for(const p of PAGES){
   try{
    const body=await http(p.api);const api=parseApi(p.kind,body);
    const dom=await nav(p);validateSnapshot(p.kind,dom,api);
    const found=dom.resources.some(x=>x.includes(p.kind==='categories'?'/categories/category-item?':'/products/companies?'));
    if(!found)throw Error('No native API request visible in browser resource timing');
    log('PASS','PAGE '+p.path,`${p.kind==='categories'?dom.categories+' category titles':dom.cards+' company cards'}; native total=${api.total}`);
    if(p.kind!=='categories'){
     await verifyListToggle(p);
     await verifyPagination(p);
     // Verify filter from a fresh page before any infinite-scroll state.
     if(FILTER_INPUTS[p.kind]){await nav(p);await verifyFilter(p)}
    }
   }catch(e){log('FAIL','PAGE '+p.path,e.message)}
  }
  if(!results.some(r=>r.state==='FAIL')){
   try{await verifySort()}catch(e){log('FAIL','company-list sort',e.message)}
  }
  try{
   const r=await fetch(origin+BRIDGE_PROBE,{method:'GET',signal:AbortSignal.timeout(10000)});
   if(r.status!==404||r.headers.get('x-sourceindia-legacy-bridge')!=='disabled')throw Error('Bridge unexpectedly enabled');
   log('PASS','legacy bridge default-deny','HTTP 404 disabled');
  }catch(e){log('FAIL','legacy bridge default-deny',e.message)}
 }catch(e){log('FAIL','browser startup',e.message)}
 finally{
  if(cdp){try{await cdp.call('Browser.close')}catch{};try{cdp.close()}catch{}}
  if(browser){try{browser.kill()}catch{};if(process.platform==='win32'&&browser.pid)spawnSync('taskkill',['/PID',String(browser.pid),'/T','/F'],{stdio:'ignore',timeout:3000})}
  if(profile){try{rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:250})}catch{}}
  const summary={generated_at:new Date().toISOString(),origin,results,pass:results.filter(r=>r.state==='PASS').length,fail:results.filter(r=>r.state==='FAIL').length,skip:results.filter(r=>r.state==='SKIP').length,certified:false};
  summary.certified=summary.fail===0&&summary.skip===0&&PAGES.every(p=>results.some(r=>r.state==='PASS'&&r.name==='PAGE '+p.path));
  const reportDir=resolve('migration/reports');mkdirSync(reportDir,{recursive:true});
  writeFileSync(join(reportDir,'bulk230-browser-live.json'),JSON.stringify(summary,null,2)+'\n');
  writeFileSync(join(reportDir,'bulk230-browser-live.md'),[`# BULK230 actual browser acceptance`,``, `Generated: ${summary.generated_at}`,`Origin: ${origin}`,`Outcome: ${summary.certified?'BROWSER_ACCEPTED':'NOT_FULLY_ACCEPTED'}`,`PASS=${summary.pass} FAIL=${summary.fail} SKIP=${summary.skip}`,``,...results.map(r=>`- ${r.state} ${r.name}: ${r.detail}`),'','This is public-browser acceptance only; it does not certify authenticated data/write parity.',''].join('\n'));
  console.log(`BULK230 BROWSER: PASS=${summary.pass} FAIL=${summary.fail} SKIP=${summary.skip} ACCEPTED=${summary.certified?'YES':'NO'}`);
  console.log('Report: migration/reports/bulk230-browser-live.{json,md}');
  if(!summary.certified)process.exitCode=1;
 }
}
await main();