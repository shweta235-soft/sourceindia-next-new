import {bulk116CompanyList} from '../src/lib/localBulk116ProductsContracts.mjs';
import {readFileSync} from 'node:fs';
const read=x=>readFileSync(x,'utf8');const url=p=>'http://localhost:3000/v2/api/products/companies?'+new URLSearchParams({status:'1',is_delete:'0',...p});
const checks=[
 ['buyer item_category native relation',()=>!!bulk116CompanyList(url({is_seller:'0',item_category:'1'}))],
 ['buyer item_subcategory native relation',()=>!!bulk116CompanyList(url({is_seller:'0',item_subcategory:'1'}))],
 ['buyer category+type paired to one record',()=>{const x=bulk116CompanyList(url({is_seller:'0',item_category:'1',item_subcategory:'2'}));return x&&x.where.includes('bsi.item_category_id')&&x.where.includes('bsi.item_subcategory_id')}],
 ['trading interest native relation',()=>!!bulk116CompanyList(url({is_trading:'1',interest_sub_categories:'1'}))],
 ['all selected IDs bound as values',()=>{const x=bulk116CompanyList(url({is_trading:'1',interest_sub_categories:'2,3'}));return x&&x.where.includes('?,?')&&x.values.includes(2)&&x.values.includes(3)}],
 ['approved buyer and trader visibility guards',()=>{const a=bulk116CompanyList(url({item_category:'1'}));const b=bulk116CompanyList(url({interest_sub_categories:'1'}));return a?.where.includes('buyer.is_approve=1')&&b?.where.includes('trader.is_approve=1')}],
 ['nonpublic status denied',()=>bulk116CompanyList(url({status:'0'}))===null],
 ['malformed IDs denied',()=>bulk116CompanyList(url({item_subcategory:'-1'}))===null],
 ['unknown parameters denied',()=>bulk116CompanyList(url({other:'1'}))===null],
 ['trading filter visible in UI',()=>read('src/components/public/CompanyListingFilter.tsx').includes('key==="interest_sub_categories"')],
 ['native GET route and no bridge',()=>read('src/app/v2/api/products/companies/route.ts').includes('bulk116Companies')&&!read('src/app/v2/api/products/companies/route.ts').includes('legacyExpressBridgeRequest')],
 ['no raw SQL identifier interpolation from request',()=>read('src/lib/localBulk116ProductsContracts.mjs').includes('BULK228_RELATIONAL_COMPANY_FILTERS')&&!read('src/lib/localBulk116ProductsContracts.mjs').includes('buyerCategory} IN')],
];let pass=0;for(const [label,fn] of checks){let ok=false;try{ok=Boolean(fn())}catch{}console.log((ok?'MATCH ':'DIFF ')+label);pass+=Number(ok)}console.log('BULK228 STATIC: MATCH='+pass+' DIFF='+(checks.length-pass)+' TOTAL='+checks.length+'; no authenticated or Express parity assertion');if(pass!==checks.length)process.exitCode=1;
