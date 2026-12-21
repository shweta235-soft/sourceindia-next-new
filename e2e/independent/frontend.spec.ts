import {test,expect} from '@playwright/test';
const routes=['/','/categories','/companies','/products','/faq','/contact-us','/login','/registration','/get-support','/privacy-policy','/terms-conditions','/plans'];
for(const route of routes){
 test(`Public page smoke: ${route}`,async({page,baseURL})=>{
  const origin=new URL(baseURL!).origin;
  const errors:string[]=[];
  await page.context().route('**/*',r=>{const u=r.request().url();return u.startsWith(origin+'/')||u.startsWith('data:')||u.startsWith('blob:')?r.continue():r.abort();});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(`console.error: ${m.text()}`);});
  page.on('response',r=>{if(r.url().startsWith(origin+'/')&&r.status()>=400&&['document','fetch','xhr'].includes(r.request().resourceType()))errors.push(`${r.status()} ${new URL(r.url()).pathname}`);});
  const response=await page.goto(route,{waitUntil:'load'});
  expect(response?.status(),'Document HTTP status').toBeLessThan(400);
  await expect(page.locator('body')).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/Application error:|Internal Server Error|This page could not be found/i);
  expect((await page.locator('body').innerText()).trim().length).toBeGreaterThan(20);
  expect(new URL(page.url()).pathname.replace(/\/$/,'')||'/').toBe(route);
  expect(errors,'Observed page and HTTP errors').toEqual([]);
 });
}

test('Local QA mock checkout simulates success without a payment or billing write',async({page,baseURL})=>{
 const origin=new URL(baseURL!).origin;
 await page.context().route('**/*',r=>{const u=r.request().url();return u.startsWith(origin+'/')||u.startsWith('data:')||u.startsWith('blob:')?r.continue():r.abort();});
 await page.route(/\/v2\/api\/membership_plans\?is_delete=0$/,route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify([
  {id:901,name:'QA Mock Plan',elcina_plan:1,price:500,enquiries:10,category:2,product:3,expire_days:365},
  {id:902,name:'QA Mock Plan',elcina_plan:0,price:700,enquiries:10,category:2,product:3,expire_days:365},
 ])}));
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(`console.error: ${m.text()}`);});
 const response=await page.goto('/plans',{waitUntil:'load'});
 expect(response?.status()).toBeLessThan(400);
 await page.getByRole('button',{name:'Test checkout for QA Mock Plan (member)'}).click();
 const dialog=page.getByRole('dialog',{name:'Local QA mock checkout'});
 await expect(dialog).toContainText('₹500');
 await expect(dialog).toContainText('will not contact a payment provider');
 await dialog.getByRole('button',{name:'Simulate successful payment'}).click();
 await expect(dialog.getByRole('status')).toHaveText('Mock payment complete.');
 await expect(dialog).toContainText('No payment was collected. No subscription or billing record was created.');
 await dialog.getByRole('button',{name:'Close'}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 expect(errors).toEqual([]);
});
