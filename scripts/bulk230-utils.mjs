/** Public-only read-only BULK230 acceptance helpers. */
export const PAGES = Object.freeze([
 {path:'/categories',kind:'categories',api:'/v2/api/categories/category-item?is_delete=0&status=1&is_home=0&limit=50'},
 {path:'/company-list',kind:'seller',api:'/v2/api/products/companies?status=1&is_delete=0&is_seller=1&limit=12&page=1'},
 {path:'/buyer-list',kind:'buyer',api:'/v2/api/products/companies?status=1&is_delete=0&is_seller=0&limit=12&page=1'},
 {path:'/trading-list',kind:'trading',api:'/v2/api/products/companies?status=1&is_delete=0&is_trading=1&limit=12&page=1'}
]);
export const BRIDGE_PROBE='/v2/api/__bulk225_unregistered_safe_probe__';
export const ERROR_PATTERNS=[/Unable to load categories\. Please try again later\./i,/Companies could not be loaded\. Please try again\./i];
export const FILTER_INPUTS=Object.freeze({buyer:'input[name="itemCategory"]',trading:'input[name="interest_sub_categories"]'});
export function parseApi(kind,body){
 if(kind==='categories'){
  if(!Array.isArray(body))throw Error('Expected native categories JSON array');
  if(body.some(c=>!c||typeof c!=='object'||(!('name' in c))))throw Error('Category object lacks a name');
  return {total:body.length};
 }
 if(!body||typeof body!=='object'||Array.isArray(body)||!Array.isArray(body.companies)||!Number.isSafeInteger(body.total)||body.total<0)throw Error('Expected {total:nonnegative integer,companies:[]}');
 if(body.companies.length>12||body.companies.length>body.total)throw Error('Company page size exceeds limit/total');
 const ids=body.companies.map(c=>String(c?.id??''));
 if(ids.some(v=>!v)||new Set(ids).size!==ids.length)throw Error('Missing or duplicate company IDs');
 return {total:body.total,page:ids.length};
}
export function evaluatePageSnapshot(){
 const alerts=Array.from(document.querySelectorAll('[role="alert"],.alert-danger')).map(el=>(el.textContent||'').trim()).filter(Boolean);
 const cats=Array.from(document.querySelectorAll('.categoryMainTitle')).map(el=>el.textContent?.trim()).filter(Boolean);
 const cards=document.querySelectorAll('article.comapnycardlogo').length;
 const countNode=Array.from(document.querySelectorAll('p')).find(el=>/^\s*[\d,]+\s+Companies\s*$/.test(el.textContent||''));
 const total=countNode?Number((countNode.textContent||'').replace(/[^\d]/g,'')):null;
 const resources=performance.getEntriesByType('resource').map(x=>x.name).filter(x=>x.includes('/v2/api/'));
 return {path:location.pathname,ready:document.readyState,alerts,categories:cats.length,categoryLinks:document.querySelectorAll('a.categoryPromoBtn').length,cards,total,loading:(document.body?.innerText||'').includes('Loading companies...'),noCompanies:(document.body?.innerText||'').includes('No companies found.'),resources:resources.slice(-40),filterBuyer:document.querySelectorAll('input[name="itemCategory"]').length,filterTrading:document.querySelectorAll('input[name="interest_sub_categories"]').length,listButton:Array.from(document.querySelectorAll('button')).some(b=>(b.textContent||'').includes('List View'))};
}
export function validateSnapshot(kind,data,apiData){
 if(!data||typeof data!=='object')throw Error('Browser did not return a DOM snapshot');
 if(data.alerts?.some(v=>ERROR_PATTERNS.some(r=>r.test(v))))throw Error('Browser rendered data-load error: '+data.alerts.join(' ').slice(0,150));
 if(kind==='categories'){
  if(!data.categories||!data.categoryLinks)throw Error('Category cards/Explore links not rendered');
  if(apiData.total>0&&data.categories>apiData.total)throw Error('Rendered categories exceed native total');
  return;
 }
 if(data.cards<1)throw Error('No company cards rendered');
 if(!Number.isSafeInteger(data.total))throw Error('Company total label not rendered');
 if(data.total!==apiData.total)throw Error(`Browser total ${data.total} differs from native API total ${apiData.total}`);
 if(data.cards>data.total)throw Error('Rendered card count exceeds native total');
}