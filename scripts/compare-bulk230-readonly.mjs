/** BULK230 static page/native path checks; no changes to src. */
import {readFileSync} from 'node:fs';
import {PAGES,FILTER_INPUTS} from './bulk230-utils.mjs';
const read=p=>readFileSync(p,'utf8');
const categories=read('src/components/public/CategoriesPage.tsx');
const companies=read('src/components/public/CompanyListingFilter.tsx');
const api=read('src/lib/api.ts');
const bridge=read('src/app/v2/api/[...legacy]/route.ts');
const checks=[
 ['four page entry points registered',()=>PAGES.every(x=>read('src/app'+x.path+'/page.tsx').includes(x.kind==='categories'?'CategoriesPage':'CompanyListingFilter'))],
 ['categories render titles and anchors',()=>categories.includes('categoryMainTitle')&&categories.includes('categoryPromoBtn')],
 ['categories use numeric limit',()=>!categories.includes('limit=undefined')],
 ['company list presents card & total counts',()=>companies.includes('comapnycardlogo')&&companies.includes(' Companies')],
 ['company modes filter explicitly',()=>['is_seller","1','is_seller","0','is_trading","1'].every(t=>companies.includes(t))],
 ['company sorting and pagination',()=>companies.includes('sort_by')&&companies.includes('loadSentinel')&&companies.includes('setPage(current=>current+1)')],
 ['buyer/trading filter inputs available',()=>companies.includes('item_category')&&companies.includes('interest_sub_categories')&&!!FILTER_INPUTS.buyer&&!!FILTER_INPUTS.trading],
 ['client API base is same-origin native',()=>api.includes('/v2/api')&&!api.includes('legacyServerBase')],
 ['bridge catch-all default-deny',()=>bridge.includes('defaultDeny')&&bridge.includes('SOURCEINDIA_LEGACY_BRIDGE_ENABLED')],
 ['BULK230 leaves native route files intact',()=>read('src/app/v2/api/products/companies/route.ts').includes('bulk116Companies')],
 ];
let pass=0;for(const [title,fn] of checks){let ok=false;try{ok=!!fn()}catch{};console.log((ok?'MATCH ':'DIFF ')+title);pass+=Number(ok)}
console.log(`BULK230 STATIC: MATCH=${pass} DIFF=${checks.length-pass} TOTAL=${checks.length}; browser runtime separately required`);
if(pass!==checks.length)process.exitCode=1;