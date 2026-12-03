/** BULK229: zero-write checks against checked-in current source. */
import {readFileSync} from 'node:fs';
import {bulk116CompanyList} from '../src/lib/localBulk116ProductsContracts.mjs';
const read=path=>readFileSync(path,'utf8');
const source=read('src/lib/localBulk116ProductsContracts.mjs');
const handler=read('src/lib/localBulk116Products.ts');
const ui=read('src/components/public/CompanyListingFilter.tsx');
const bridge=read('src/app/v2/api/[...legacy]/route.ts');
const spec=p=>bulk116CompanyList('http://localhost:3000/v2/api/products/companies?'+new URLSearchParams({status:'1',is_delete:'0',limit:'12',page:'1',...p}));
const checks=[
 ['seller public scope',()=>spec({is_seller:'1'})?.where.includes('ux.is_approve=1')],
 ['buyer public scope',()=>spec({is_seller:'0'})?.where.includes('u2.is_seller IN (?)')],
 ['trading public scope',()=>spec({is_trading:'1'})?.where.includes('u2.is_trading IN (?)')],
 ['buyer category relationship',()=>spec({is_seller:'0',item_category:'1'})?.where.includes('bsi.item_category_id IN (?)')],
 ['buyer item type relationship',()=>spec({is_seller:'0',item_subcategory:'1'})?.where.includes('bsi.item_subcategory_id IN (?)')],
 ['trading sourcing-interest relationship',()=>spec({is_trading:'1',interest_sub_categories:'1'})?.where.includes('bi.activity_id IN (?)')],
 ['shared count and list filters',()=>handler.includes('COUNT(*) AS total')&&handler.includes('WHERE ${spec.where}')&&handler.includes('spec.values,spec.limit,spec.offset')],
 ['stable pagination and sort',()=>spec({page:'2'})?.offset===12&&spec({})?.order.includes('ci.company_id DESC')],
 ['non-public status rejected',()=>spec({status:'0'})===null&&spec({unknown:'1'})===null],
 ['trading filter visible in UI',()=>ui.includes('key==="interest_sub_categories"')&&ui.includes('q.set("is_trading","1")')],
 ['bridge default-deny untouched',()=>bridge.includes('SOURCEINDIA_LEGACY_BRIDGE_ENABLED')&&bridge.includes('defaultDeny')],
 ['no raw selected IDs inside SQL',()=>source.includes('BULK228_RELATIONAL_COMPANY_FILTERS')&&!spec({item_category:'989898'})?.where.includes('989898')],
];let pass=0;for(const [name,check] of checks){let ok=false;try{ok=Boolean(check())}catch{};console.log((ok?'MATCH ':'DIFF ')+name);pass+=Number(ok)}
console.log(`BULK229 STATIC: MATCH=${pass} DIFF=${checks.length-pass} TOTAL=${checks.length}; no authenticated/Express parity`);
if(pass!==checks.length)process.exitCode=1;