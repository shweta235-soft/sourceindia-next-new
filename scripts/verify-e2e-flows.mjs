/**
 * BULK261: non-destructive SourceIndia HTTP and Mailpit E2E verifier.
 * Prints only real FAIL diagnostics by default; records unverified checks in JSON. Writes ONLY
 * disposable fixtures in an explicitly acknowledged isolated QA database.
 * This is an HTTP/API verifier, not a browser UI assertion engine.
 * JSON report: migration/reports/bulk261-e2e-flows.json (no credentials).
 */
import { readFile, mkdir, writeFile, access, mkdtemp, rm } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import process from 'node:process';

const root = process.cwd();
const issues = [], results = [];
const runId = randomUUID().slice(0, 12);
const stamp = `SI-E2E-${runId}`;
const mask = value => String(value ?? 'unknown').replace(/(Bearer\s+)[A-Za-z0-9._~-]+/gi, '$1[redacted]').replace(/(si_admin_session=)[^\s;&]+/gi,'$1[redacted]').slice(0,260);
function result(name, outcome, detail = '') {
  results.push({ name, outcome, ...(detail ? { detail: mask(detail) } : {}) });
  if (outcome === 'FAIL') { const line = `${outcome} ${name}: ${mask(detail)}`; issues.push(line); console.error(line); }
  if (outcome === 'UNVERIFIED' && process.env.SI_E2E_PRINT_UNVERIFIED === '1') console.error(`UNVERIFIED ${name}: ${mask(detail)}`);
}
function isLoopback(input) {
  try { const u = new URL(input); return u.protocol === 'http:' && ['127.0.0.1','localhost','[::1]','::1'].includes(u.hostname) && !u.username && !u.password && (u.pathname === '/' || !u.pathname) && !u.search && !u.hash; } catch { return false; }
}
async function selfCheck() {
  const src = await readFile(join(root,'src/lib/localBulk115Location.ts'),'utf8');
  if (!/input\s*===\s*null\s*\|\|\s*input\.trim\(\)\s*===\s*['"]['"]/.test(src)) throw new Error('Location empty-filter fix is missing');
  if (!src.includes('filterKeys') || !src.includes('locationPathId')) throw new Error('Strict state filters were not retained');
  const route = await readFile(join(root,'src/app/v2/api/location/states/[country_id]/route.ts'),'utf8');
  if (!route.includes('bulk115StatesForCountry')) throw new Error('State route no longer uses verified native handler');
}
if (process.argv.includes('--self-check')) {
  try { await selfCheck(); } catch (e) { console.error('FAIL installer self-check: '+mask(e.message)); process.exitCode=1; }
} else {
  try { const {loadEnvConfig}=await import('@next/env'); loadEnvConfig(root,true); } catch { /* independently supplied SI_E2E_* still work */ }
  const base = process.env.SI_E2E_BASE_URL || 'http://localhost:3000';
  const mailpit = process.env.SI_E2E_MAILPIT_URL || 'http://localhost:8025';
  const adminRaw = (process.env.SI_E2E_ADMIN_COOKIE || '').trim();
  const adminCookie = adminRaw ? (adminRaw.includes('si_admin_session=') ? adminRaw : `si_admin_session=${adminRaw}`) : '';
  const buyer = (process.env.SI_E2E_BUYER_TOKEN || '').trim();
  const seller = (process.env.SI_E2E_SELLER_TOKEN || '').trim();
  const headersFor = (kind='public') => kind === 'admin' ? (adminCookie ? { Cookie: adminCookie } : {}) : kind === 'buyer' ? (buyer ? { Authorization: `Bearer ${buyer}` } : {}) : kind === 'seller' ? (seller ? { Authorization: `Bearer ${seller}` } : {}) : {};
  const url = path => new URL(path, base).toString();
  async function request(name, path, {method='GET',body,kind='public',headers={},expected=[200],timeout=12000,quiet=false}={}) {
    let response;
    try {
      const h = { Accept: 'application/json', ...headersFor(kind), ...headers };
      if (method !== 'GET' && method !== 'HEAD') h.Origin = new URL(base).origin;
      if (body !== undefined) h['Content-Type'] = 'application/json';
      response = await fetch(url(path), {method,headers:h,body:body===undefined?undefined:JSON.stringify(body),redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(timeout)});
      const raw = await response.text();
      let data; try {data=JSON.parse(raw);}catch{data=raw.slice(0,1000);}
      const ok = expected.includes(response.status);
      if (!quiet) result(name, ok?'PASS':'FAIL',ok?'':`HTTP ${response.status}; expected ${expected.join('/')} ${typeof data==='string'?data.slice(0,100):data?.message||data?.error||''}`);
      return {ok,status:response.status,data,headers:response.headers};
    } catch(e) {
      if (!quiet) result(name,'FAIL',e?.name==='TimeoutError'?'Timeout communicating with local Next.js':e?.message);
      return {ok:false,status:0,data:null};
    }
  }
  async function probe(name,path,kind='public',options={}) {return request(name,path,{kind,...options});}
  // Use the Chrome DevTools Protocol instead of --dump-dom. On Windows a
  // Chrome --dump-dom child can exit 0 with empty stdout while the page works.
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  function browserBinaryCandidates() {
    const env=process.env;
    return [env.SI_E2E_CHROME_PATH,env.BULK230_BROWSER_PATH,
      env['ProgramFiles(x86)'] && join(env['ProgramFiles(x86)'],'Microsoft','Edge','Application','msedge.exe'),
      env.ProgramFiles && join(env.ProgramFiles,'Microsoft','Edge','Application','msedge.exe'),
      env.PROGRAMFILES && join(env.PROGRAMFILES,'Google','Chrome','Application','chrome.exe'),
      env['PROGRAMFILES(X86)'] && join(env['PROGRAMFILES(X86)'],'Google','Chrome','Application','chrome.exe'),
      env.LOCALAPPDATA && join(env.LOCALAPPDATA,'Google','Chrome','Application','chrome.exe'),
      '/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'
    ].filter(Boolean);
  }
  async function cdpConnect(wsUrl) {
    if (typeof WebSocket === 'undefined') throw Error('Node.js WebSocket support is unavailable (Node 22+ required)');
    const ws=new WebSocket(wsUrl), pending=new Map();
    let seq=0;
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('CDP WebSocket handshake timeout')),6000);
      ws.onopen=()=>{clearTimeout(timer);resolve();};
      ws.onerror=()=>{clearTimeout(timer);reject(Error('CDP WebSocket connection failed'));};
    });
    ws.onmessage=e=>{
      let payload; try {payload=JSON.parse(String(e.data));} catch{return;}
      const task=pending.get(payload.id);if(!task)return;
      pending.delete(payload.id);clearTimeout(task.timer);
      payload.error ? task.reject(Error(payload.error.message||'Browser protocol error')) : task.resolve(payload.result);
    };
    ws.onclose=()=>{for(const t of pending.values()){clearTimeout(t.timer);t.reject(Error('Browser disconnected'));}pending.clear();};
    return {
      call(method,params={}){return new Promise((resolve,reject)=>{
        const id=++seq;
        const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP '+method+' timed out'));},15000);
        pending.set(id,{timer,resolve,reject});
        ws.send(JSON.stringify({id,method,params}));
      });}, close(){ws.close();}
    };
  }
  async function browserPublicSmoke() {
    if (process.env.SI_E2E_SKIP_BROWSER === '1') {
      result('Chrome/Edge DOM smoke','UNVERIFIED','Explicitly disabled via SI_E2E_SKIP_BROWSER=1');
      return;
    }
    const installed=[];
    for (const p of [...new Set(browserBinaryCandidates())]) {
      try { await access(p); installed.push(p); } catch { /* try next browser */ }
    }
    if (!installed.length) {
      result('Chrome/Edge DOM smoke','UNVERIFIED',
        'Chrome/Edge executable not found. Set SI_E2E_CHROME_PATH to the full local browser executable path');
      return;
    }
    const diagnostics=[];
    let browser=null, cdp=null, profile=null;
    const startupTimeout=10000;
    // Try a second installed browser if enterprise policy/Chrome startup prevents CDP.
    // A failed launch is unverified, never proof that a public page is broken.
    try {
      for (const binary of installed) {
        if (cdp) break;
        for (const headlessFlag of ['--headless=new','--headless']) {
          let proc=null, folder=null, stderr='', launchError='';
          try {
            folder=await mkdtemp(join(tmpdir(),'si-e2e-cdp-'));
            proc=spawn(binary,[headlessFlag,'--disable-gpu','--disable-extensions',
              '--disable-background-networking','--no-first-run','--no-default-browser-check',
              '--remote-allow-origins=*','--remote-debugging-port=0',
              '--user-data-dir='+folder,'--window-size=1440,900','about:blank'],
              {stdio:['ignore','ignore','pipe'],windowsHide:true});
            proc.once('error', e=>{launchError=e.message;});
            proc.stderr?.on('data', chunk=>{stderr=(stderr+String(chunk)).slice(-1200);});
            const active=join(folder,'DevToolsActivePort');
            let port=0;
            for(let elapsed=0; elapsed<startupTimeout; elapsed+=100) {
              if (existsSync(active)) {
                const n=Number(readFileSync(active,'utf8').trim().split(/\r?\n/)[0]);
                if (Number.isInteger(n) && n>0) {port=n;break;}
              }
              if (launchError || proc.exitCode!==null) break;
              await delay(100);
            }
            if (!port) throw Error(launchError ||
              (proc.exitCode!==null ? `Exited with code ${proc.exitCode}` : 'DevToolsActivePort not created'));
            const tabs=await fetch(`http://127.0.0.1:${port}/json/list`,
              {signal:AbortSignal.timeout(6000)}).then(r=>r.json());
            const tab=tabs.find(t=>t.type==='page' && t.webSocketDebuggerUrl);
            if(!tab) throw Error('CDP page target missing');
            const connected=await cdpConnect(tab.webSocketDebuggerUrl);
            await connected.call('Page.enable');
            await connected.call('Runtime.enable');
            browser=proc; proc=null;
            profile=folder; folder=null;
            cdp=connected;
            break;
          } catch(e) {
            const name=binary.replace(/^.*[\\/]/,'');
            const trimmed=stderr.replace(/\s+/g,' ').trim().slice(0,170);
            diagnostics.push(`${name} ${headlessFlag}: ${e.message}${trimmed ? ' ('+trimmed+')' : ''}`);
          } finally {
            if(proc) {
              try {proc.kill();} catch {}
              if(process.platform==='win32' && proc.pid)
                spawnSync('taskkill',['/PID',String(proc.pid),'/T','/F'],{stdio:'ignore',timeout:3000});
            }
            if(folder) await rm(folder,{recursive:true,force:true,maxRetries:3,retryDelay:200}).catch(()=>{});
          }
        }
      }
      if(!cdp) {
        result('Chrome/Edge DOM smoke','UNVERIFIED',
          'Browser CDP unavailable after trying installed browsers. '+diagnostics.slice(0,4).join('; ')+
          '. Browser launch or local security policy requires investigation');
        return;
      }
      const rendered=['/','/products?category_id=1&subcategory_id=9&item_category_id=17&item_subcategory_id=69',
        '/registration','/login','/get-support','/categories','/companies'];
      for(const path of rendered) {
        try {
          await cdp.call('Page.navigate',{url:url(path)});
          const until=Date.now()+18000;
          let snapshot=null;
          while(Date.now()<until) {
            const evaluated=await cdp.call('Runtime.evaluate',
              {expression:`(()=>({url:location.href,ready:document.readyState,body:!!document.body,html:!!document.documentElement,text:(document.body?.innerText||'').trim().length}))()`,returnByValue:true});
            const candidate=evaluated?.result?.value;
            if(candidate && candidate.html && candidate.body && candidate.ready==='complete' && candidate.text>=12 &&
               new URL(candidate.url).pathname===new URL(url(path)).pathname) {snapshot=candidate;break;}
            await delay(250);
          }
          result('Browser rendered '+path,snapshot?'PASS':'FAIL',
            snapshot?'':'No complete visible HTML DOM within 18 seconds');
        } catch(e) {result('Browser rendered '+path,'FAIL',e.message);}
      }
    } catch(e) {
      result('Chrome/Edge DOM smoke','FAIL','Browser started but DOM checks interrupted: '+e.message);
    } finally {
      if(cdp) {try{cdp.close();}catch{}}
      if(browser) {
        try{browser.kill();}catch{}
        if(process.platform==='win32' && browser.pid)
          spawnSync('taskkill',['/PID',String(browser.pid),'/T','/F'],{stdio:'ignore',timeout:3000});
      }
      if(profile) await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:200}).catch(()=>{});
    }
  }
  async function mailpitProbe() {
    if(!isLoopback(mailpit)){result('Mailpit endpoint','FAIL','Mailpit URL must be a loopback HTTP origin');return;}
    try {
      const r=await fetch(new URL('/api/v1/messages',mailpit),{signal:AbortSignal.timeout(5000),redirect:'error'});
      if(!r.ok) throw Error(`Mailpit API HTTP ${r.status}`);
      const body=await r.json();
      if(!Array.isArray(body?.messages))throw Error('Unexpected Mailpit messages response');
      result('Mailpit API','PASS');
    } catch(e){result('Mailpit API','FAIL',e.message);}
  }
  const pages=[
    '/', '/products?category_id=1&subcategory_id=9&item_category_id=17&item_subcategory_id=69',
    '/categories','/companies','/registration','/login','/contact-us',
    '/faq','/knowledge-center','/get-support','/plans'
  ];
  const publicApi=[
    'location/countries','location/states','location/cities','location/cities/1',
    'categories?is_delete=0','sub_categories?is_delete=0','item_category?is_delete=0',
    'item_sub_category?is_delete=0','products?is_delete=0&status=1&is_approve=1&page=1&limit=2',
    'products/count','products/companies?is_delete=0','faqs','faq_categories','knowledge_center',
    'front_menu','ticket_categories','testimonials','settings/front-site',
    'categories/count','sub_categories/count','item_category/count','item_sub_category/count','items/count',
    'enquiries/count','open_enquiries/count'
  ];
  const adminCounts=['sellers/count','buyers/count','categories/count','sub_categories/count','item_category/count','item_sub_category/count','items/count','products/count','enquiries/count'];
  const adminListResources=['categories','sub_categories','item_category','item_sub_category','items','products','faqs','faq_categories','knowledge_center','emails','seller_mail_histories','ticket_categories','tickets','enquiries','roles','sub_admin','membership_plan','users','buyers','sellers','registrations','front_menu','home_banners','seo_pages','contacts','open_enquiries','user_activity'];
  const qaDb=(process.env.DB_NAME||'').trim();
  const qaHost=(process.env.DB_HOST||'').trim().toLowerCase();
  const qaAllowed=process.env.SI_E2E_ALLOW_QA_WRITES==='1'&&process.env.SI_E2E_QA_DB_ACK===qaDb&&/(?:^|[_-])(qa|test|sandbox)(?:[_-]|$)/i.test(qaDb)&&['127.0.0.1','localhost','::1'].includes(qaHost)&&!!qaDb;
  const reportFile=join(root,'migration','reports','bulk261-e2e-flows.json');

  try {
    if (!isLoopback(base)){result('Target safety','FAIL','SI_E2E_BASE_URL must be http://localhost:3000 or another local HTTP origin');}
    else {
      await mailpitProbe();
      await browserPublicSmoke();
      for(const page of pages) {
        const r=await request(`Public page ${page}` ,page,{headers:{Accept:'text/html'},quiet:true});
        const valid=r.status===200 && typeof r.data==='string' && /<html[\s>]/i.test(r.data);
        result(`Public page ${page}`,valid?'PASS':'FAIL',valid?'':`Expected 200 HTML, got ${r.status}`);
      }
      for(const api of publicApi)await probe('Public API '+api,'/v2/api/'+api);
      await probe('Private site settings rejects anonymous access','/v2/api/settings/site','public',{expected:[401]});
      const settingsSecret=(process.env.SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN||'').trim();
      if(settingsSecret.length>=32)await probe('Private site settings authorized access','/v2/api/settings/site','public',{headers:{Authorization:'Bearer '+settingsSecret}});
      const state=' /v2/api/location/states/101';
      const noFilter=await request('States no filter',state.trim());
      const emptyQuery='category_ids=&subcategory_ids=&item_category_ids=&item_subcategory_ids=';
      const empty=await request('States empty filters',state.trim()+'?'+emptyQuery);
      if(noFilter.ok&&empty.ok){
        const same=JSON.stringify(noFilter.data)===JSON.stringify(empty.data);
        result('States empty-filter equivalence',same?'PASS':'FAIL',same?'':'Empty filters returned different data from absent filters');
      }
      await probe('States mixed empty and populated','/v2/api/location/states/101?category_ids=1&subcategory_ids=&item_category_ids=&item_subcategory_ids=');
      await probe('States invalid CSV rejection','/v2/api/location/states/101?category_ids=1,,2','public',{expected:[400]});
      await probe('States duplicate parameter rejection','/v2/api/location/states/101?category_ids=1&category_ids=2','public',{expected:[400]});
      await probe('States invalid country rejection','/v2/api/location/states/not-an-id','public',{expected:[400]});
      const emptySub=await request('Category POST empty selection','/v2/api/sub_categories/categories',{method:'POST',body:{categories:[]}});
      if(emptySub.ok)result('Category POST empty returns []',Array.isArray(emptySub.data)&&emptySub.data.length===0?'PASS':'FAIL','Expected [] with no selection');

      await request('Anonymous account authorization','/api/account/session',{expected:[401]});
      await request('Anonymous admin authorization','/admin/dashboard-native-data?resource=sellers/count',{expected:[401]});
      if(!buyer) result('Buyer E2E','UNVERIFIED','SI_E2E_BUYER_TOKEN is required to test signed buyer workflows');
      else {
        for(const p of ['/api/account/session','/v2/api/signup/profile','/api/account/enquiries','/api/account/products','/api/account/lead-inbox']) await probe('Buyer '+p,p,'buyer');
      }
      if(!seller) result('Seller E2E','UNVERIFIED','SI_E2E_SELLER_TOKEN is required to test signed seller workflows');
      else {
        for(const p of ['/api/account/session','/v2/api/signup/profile','/api/account/products','/api/account/enquiries','/api/account/lead-inbox']) await probe('Seller '+p,p,'seller');
      }
      if(!adminCookie) result('Admin E2E','UNVERIFIED','SI_E2E_ADMIN_COOKIE is required for signed Admin API workflows');
      else {
        for(const p of adminCounts)await probe('Admin dashboard '+p,'/admin/dashboard-native-data?resource='+encodeURIComponent(p),'admin');
        for(const r of adminListResources)await probe('Admin grid '+r,'/v2/api/'+r+'/server-side?page=1&limit=2','admin');
        await probe('Admin sellers grid','/admin/member-data?kind=sellers&variant=all&page=1&limit=2&sortBy=id&sort=DESC','admin');
      }
      if(!qaAllowed)result('QA CRUD writes','UNVERIFIED','Writes require an isolated *_qa DB, SI_E2E_ALLOW_QA_WRITES=1 and matching SI_E2E_QA_DB_ACK; original DB left untouched');
      else if(!adminCookie)result('QA CRUD writes','UNVERIFIED','Signed Admin cookie required to exercise QA CRUD safely');
      else await runQaCrud();
      result('Remaining Public/Account/Admin write flows','UNVERIFIED','OTP registration, account uploads, Admin Enquiry/Mail/Settings and other writes require disposable QA fixtures and complete cleanup contracts');
      result('Automated UI form interactions','UNVERIFIED','HTTP probes cannot validate DOM interactions, CKEditor, file uploads, or actual browser click handlers');
    }
  } catch(e) {result('Unexpected E2E runner failure','FAIL',e.message);} finally {
    const report={name:'BULK261 V3 SourceIndia API E2E',at:new Date().toISOString(),base,qaWritesEnabled:qaAllowed,checks:results,failures:results.filter(r=>r.outcome==='FAIL').length,unverified:results.filter(r=>r.outcome==='UNVERIFIED').length,passed:results.filter(r=>r.outcome==='PASS').length,certified:results.every(r=>r.outcome==='PASS'),note:'HTTP API checks and CDP browser DOM; QA-only fixture writes. Unverified workflows remain unverified.'};
    try{await mkdir(dirname(reportFile),{recursive:true});await writeFile(reportFile,JSON.stringify(report,null,2)+'\n','utf8');}catch(e){console.error('FAIL report write: '+mask(e.message));process.exitCode=1;}
    // Exit 1 = genuine FAIL; exit 2 = no FAIL but incomplete coverage; exit 0 = all PASS.
    if(issues.length)process.exitCode=1; else if(results.some(r=>r.outcome==='UNVERIFIED'))process.exitCode=2;
  }

  async function runQaCrud(){
    // Every create is tied to a unique name and every record is deleted in finally.
    // HTTP commits cannot be rolled back across requests: explicit cleanup is verified.
    const created=[];
    const qaToken = process.env.SI_E2E_TICKET_CATEGORY_QA_TOKEN || process.env.SOURCEINDIA_TICKET_CATEGORY_QA_TOKEN || '';
    const faqToken = process.env.SI_E2E_FAQ_CATEGORY_QA_TOKEN || process.env.SOURCEINDIA_FAQ_CATEGORIES_QA_TOKEN || '';
    const writeAuth=(token)=>({ ...(token?{Authorization:'Bearer '+token}:{}), ...headersFor('admin')});
    const crud = (name,path,method,body,token,expected=[200])=>request(name,path,{method,body,kind:'admin',headers:writeAuth(token),expected});
    const cleanup=async(record)=>{
      const t=record.type==='faq'?faqToken:record.type==='ticket'?qaToken:'';
      const r=await crud('Cleanup '+record.type+' '+record.id,record.path+'/'+record.id,'DELETE',undefined,t,[200]);
      if(!r.ok)result('QA cleanup incomplete','FAIL',`Could not remove isolated QA ${record.type} id ${record.id}`);
    };
    let ticketId=null;
    try {
      const f=await crud('FAQ create','/v2/api/faq_categories','POST',{name:stamp+' faq',status:1},faqToken,[201]);
      if(f.ok){const id=Number(f.data?.faqCategory?.id);if(!Number.isSafeInteger(id)||id<1)result('FAQ create ID','FAIL','No valid id');else{
        created.push({type:'faq',path:'/v2/api/faq_categories',id});
        await crud('FAQ update',`/v2/api/faq_categories/${id}`,'PUT',{name:stamp+' faq-updated',status:1},faqToken);
        await crud('FAQ status',`/v2/api/faq_categories/${id}/status`,'PATCH',{status:0},faqToken);
        await probe('FAQ readback',`/v2/api/faq_categories/${id}`);
      }}
      const t=await crud('Ticket category create','/v2/api/ticket_categories','POST',{name:stamp+' ticket',email:`${runId}@example.test`,status:1},qaToken,[201]);
      if(t.ok){const id=Number(t.data?.ticketCategory?.id);if(!Number.isSafeInteger(id)||id<1)result('Ticket category create ID','FAIL','No valid id');else{
        ticketId=id;created.push({type:'ticket',path:'/v2/api/ticket_categories',id});
        await crud('Ticket category update',`/v2/api/ticket_categories/${id}`,'PUT',{name:stamp+' ticket-updated',email:`${runId}@example.test`,status:1},qaToken);
        await crud('Ticket category status',`/v2/api/ticket_categories/${id}/status`,'PATCH',{status:0},qaToken);
        await probe('Ticket category readback',`/v2/api/ticket_categories/${id}`);
      }}
      if(ticketId){
        const role=await crud('Role create','/v2/api/roles','POST',{name:stamp+' role',ticket_category:ticketId,status:1},'',[201]);
        if(role.ok){const id=Number(role.data?.roles?.id);if(!Number.isSafeInteger(id)||id<1)result('Role create ID','FAIL','No valid id');else{
          created.push({type:'role',path:'/v2/api/roles',id});
          await crud('Role update',`/v2/api/roles/${id}`,'PUT',{name:stamp+' role-updated',ticket_category:ticketId,status:1},'');
          await crud('Role status',`/v2/api/roles/${id}/status`,'PATCH',{status:0},'');
          await probe('Role readback',`/v2/api/roles/${id}`,'admin');
        }}
        const bulkRole=await crud('Role bulk fixture create','/v2/api/roles','POST',{name:stamp+' role-bulk',ticket_category:ticketId,status:1},'',[201]);
        if(bulkRole.ok){const bulkId=Number(bulkRole.data?.roles?.id);
          if(Number.isSafeInteger(bulkId)&&bulkId>0){
            const record={type:'role',path:'/v2/api/roles',id:bulkId};created.push(record);
            const deleted=await crud('Role Delete Selected','/v2/api/roles/delete-selected','DELETE',{ids:[bulkId]},'');
            if(deleted.ok)created.splice(created.indexOf(record),1);
          } else result('Role bulk fixture ID','FAIL','No valid created id');
        }
      }
      const bulkTicket=await crud('Ticket bulk fixture create','/v2/api/ticket_categories','POST',{name:stamp+' ticket-bulk',email:`${runId}@example.test`,status:1},qaToken,[201]);
      if(bulkTicket.ok){const bulkId=Number(bulkTicket.data?.ticketCategory?.id);
        if(Number.isSafeInteger(bulkId)&&bulkId>0){
          const record={type:'ticket',path:'/v2/api/ticket_categories',id:bulkId};created.push(record);
          const deleted=await crud('Ticket Delete Selected','/v2/api/ticket_categories/delete-selected','DELETE',{ids:[bulkId]},qaToken);
          if(deleted.ok)created.splice(created.indexOf(record),1);
        } else result('Ticket bulk fixture ID','FAIL','No valid created id');
      }
    } finally {
      for (const record of created.reverse()) await cleanup(record);
    }
  }
}