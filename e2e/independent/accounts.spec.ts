import {test,expect,type Page,type BrowserContext} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
const password=process.env.SI_QA_PASSWORD;
const fixtures=JSON.parse(process.env.SI_QA_FIXTURES||'{}');
const roles=['admin','buyer','seller'] as const;
type Role=typeof roles[number];
type AuthState={cookies:Awaited<ReturnType<BrowserContext['cookies']>>;token?:string};
const authStates:Partial<Record<Role,AuthState>>={};
const root=path.join(process.cwd(),'src','app');
function discover(dir:string):string[][]{
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
  if(e.name.startsWith('.')||e.name.startsWith('_')||e.name.startsWith('@'))return [];
  const f=path.join(dir,e.name);
  if(e.isDirectory())return discover(f);
  return /^page\.(tsx?|jsx?)$/.test(e.name)?[path.relative(root,dir).split(path.sep)]:[];
 });
}
const pages=discover(root).map(parts=>({parts,url:'/'+parts.filter(p=>p&&!/^\(.*\)$/.test(p)).join('/')}));
const sellerOnly=/^\/(add_product|my-product|edit_product|seller_enquiry|all-leads-chats)(\/|$)/;
function routes(role:Role){return pages.filter(({parts,url})=>role==='admin'?(url==='/admin'||url.startsWith('/admin/'))&&url!=='/admin/login':parts.includes('(account)')&&(role==='seller'||!sellerOnly.test(url))).map(p=>p.url).sort();}
function resolve(url:string){
 const map:Record<string,unknown>={sellerId:fixtures.seller,buyerId:fixtures.buyer,userId:fixtures.seller,ticketId:fixtures.ticket,newsletterId:fixtures.newsletter,emailId:fixtures.email,mailCode:fixtures.mailCode,productId:fixtures.product,enquiry_number:fixtures.enquiryNumber,number:fixtures.ticketNumber,id:fixtures.openEnquiry};
 return url.replace(/\[([^\]]+)\]/g,(_,k)=>{if(map[k]==null)throw Error('Missing dynamic fixture: '+k);return encodeURIComponent(String(map[k]));});
}
function originOf(page:Page){return new URL(page.url()).origin;}
async function guard(page:Page,origin:string,blockedExternal:string[]=[]){
 await page.context().route('**/*',r=>{const u=r.request().url();if(u.startsWith(origin+'/')||u.startsWith('data:')||u.startsWith('blob:'))return r.continue();blockedExternal.push(u);return r.abort();});
}
async function login(page:Page,role:Role){
 if(!password)throw Error('Isolated dummy credentials missing; launch through npm');
 const admin=role==='admin';
 await page.goto(admin?'/admin/login':'/login');
 await page.locator(admin?'#inputEmailAddress':'#login-email').fill(role+'@qa.invalid');
 await page.locator(admin?'#inputChoosePassword':'input[type=password]').fill(password);
 if(admin){
  await page.locator('button[type=submit]').first().click();
  await page.waitForURL(u=>u.pathname==='/admin/dashboard');
  expect((await page.context().cookies(originOf(page)+'/admin')).some(c=>c.name==='si_admin_session'&&!!c.value)).toBeTruthy();
 }else{
  const [response]=await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname==='/v2/api/signup/login'&&r.request().method()==='POST'),page.locator('form button.btn-primary').first().click()]);
  expect(response.status()).toBe(200);
  await page.waitForURL(u=>u.pathname==='/dashboard');
  await expect(page.locator('#account-sidebar')).toBeVisible();
  const profile=await page.evaluate(async()=>{const token=localStorage.getItem('user_token');if(!token)return {status:0,email:''};const r=await fetch('/v2/api/signup/profile',{headers:{Authorization:'Bearer '+token},cache:'no-store'});const b=await r.json();return {status:r.status,email:String(b?.user?.email??'').toLowerCase()};});
  expect(profile).toEqual({status:200,email:role+'@qa.invalid'});
 }
}
// The application intentionally rate-limits repeated login attempts per account.
// Authenticate once per dummy role and reuse that isolated session for route checks.
test.beforeAll(async({browser,baseURL})=>{
 if(!baseURL)throw Error('Isolated QA origin missing');
 const started=Date.now();
 for(const role of roles){
  const context=await browser.newContext({baseURL});
  try{
   const page=await context.newPage();
   await guard(page,new URL(baseURL).origin);
   await login(page,role);
   const token=role==='admin'?undefined:await page.evaluate(()=>localStorage.getItem('user_token')||undefined);
   authStates[role]={cookies:await context.cookies(),token};
  }finally{await context.close();}
 }
 const timingPath=process.env.SI_QA_AUTH_TIMINGS;
 if(timingPath)fs.appendFileSync(timingPath,JSON.stringify({worker:process.env.TEST_WORKER_INDEX??'0',durationMs:Date.now()-started,roles:[...roles]})+'\n');
});
async function useRoleSession(page:Page,role:Role){
 const state=authStates[role];if(!state)throw Error(`Missing isolated ${role} session`);
 if(state.cookies.length)await page.context().addCookies(state.cookies);
 if(state.token)await page.addInitScript(token=>localStorage.setItem('user_token',token),state.token);
}
for(const role of roles){
 test(`${role} login and dashboard identity`,async({page,baseURL})=>{await guard(page,new URL(baseURL!).origin);await login(page,role);});
 for(const route of routes(role)){
  test(`${role} protected route ${route}`,async({page,baseURL})=>{
   const blockedExternal:string[]=[];
   await guard(page,new URL(baseURL!).origin,blockedExternal);
   await useRoleSession(page,role);
   const url=resolve(route);
   const errors:string[]=[];
   const expectedConsoleDiagnostics:string[]=[];
   page.on('console',m=>{if(m.type()!=='error')return;const message=m.text();if(message==='Failed to load resource: net::ERR_FAILED'&&blockedExternal.some(u=>u.includes('www.amcharts.com/lib/3/amcharts.js'))){expectedConsoleDiagnostics.push(`Network guard blocked external chart script: ${blockedExternal.filter(u=>u.includes('www.amcharts.com/lib/3/amcharts.js')).join(', ')}`);return;}if(message.startsWith("Blocked script execution in 'about:srcdoc'")&&message.includes("'allow-scripts' permission is not set.")){expectedConsoleDiagnostics.push('Sandboxed email preview correctly blocked script execution in srcdoc.');return;}errors.push(`console.error: ${message}`);});
   page.on('requestfailed',r=>{if(!r.url().startsWith(new URL(baseURL!).origin+'/'))return;const failure=r.failure()?.errorText||'unknown error';const detail=`${r.resourceType()} ${new URL(r.url()).pathname}: ${failure}`;if(failure==='net::ERR_ABORTED'){expectedConsoleDiagnostics.push(`Browser cancelled an in-flight request during component navigation: ${detail}`);return;}errors.push(`requestfailed ${detail}`);});
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.url().startsWith(baseURL!+'/')&&r.status()>=400&&['document','xhr','fetch'].includes(r.request().resourceType()))errors.push(`${r.status()} ${new URL(r.url()).pathname}`);});
   const query=role==='seller'&&route==='/lead-detail/[enquiry_number]'?'?received=1':role==='seller'&&route==='/open-enquiry/[id]'?'?type=1':'';
   const response=await page.goto(url+query,{waitUntil:'load'});
   expect(response?.status()).toBeLessThan(400);
   await expect(page).toHaveURL(u=>u.pathname.replace(/\/$/,'')===(route==='/admin'?'/admin/dashboard':url));
   await expect(page.locator('body')).toBeVisible();
   if(role!=='admin')await expect(page.locator('#account-sidebar')).toBeVisible();
   await page.waitForLoadState('networkidle',{timeout:15000});
   await expect(page.locator('body')).not.toContainText(/Application error:|Internal Server Error|Your profile could not be loaded|This page could not be found/i);
   expect((await page.locator('body').innerText()).trim().length).toBeGreaterThan(20);
   if(expectedConsoleDiagnostics.length)await test.info().attach('expected-console-diagnostics',{body:JSON.stringify(expectedConsoleDiagnostics,null,2),contentType:'application/json'});
   expect(errors).toEqual([]);
  });
 }
 const guestRoutes=role==='seller'?routes(role).filter(r=>sellerOnly.test(r)):routes(role);
 for(const route of guestRoutes){
  test(`${role} guest denied ${route}`,async({page,baseURL})=>{
   await guard(page,new URL(baseURL!).origin);
   await page.goto(resolve(route),{waitUntil:'domcontentloaded'});
   await expect(page).toHaveURL(u=>u.pathname===(role==='admin'?'/admin/login':'/login'));
  });
 }
}
