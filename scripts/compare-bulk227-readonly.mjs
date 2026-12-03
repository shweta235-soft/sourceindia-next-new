import {readFileSync} from 'node:fs';
import {bulk116CompanyList} from '../src/lib/localBulk116ProductsContracts.mjs';
const read=p=>readFileSync(p,'utf8');const ui=read('src/components/public/CompanyListingFilter.tsx');const core=read('src/lib/localBulk118PublicReads.ts');
const fn=core.slice(core.indexOf('export async function getCoreActivities('),core.indexOf('export async function getCoreActivityCount('));
const checks=[
 ['core-activity active status now bound',()=>fn.includes("conditions.push('ca.status=?')")],
 ['existing deleted filter preserved',()=>fn.includes("conditions.push('ca.is_delete=?')")],
 ['public category options use native route',()=>ui.includes('/categories/product-categories')],
 ['public core-activity options use native route',()=>ui.includes('/core_activities?is_delete=0&status=1')],
 ['public state options use native route',()=>ui.includes('/location/states/101')],
 ['public sourcing-interest options use native route',()=>ui.includes('/interest_sub_categories/count_relation')],
 ['public item-category options use native route',()=>ui.includes('/item_category/getitem?status=1')],
 ['subcategory read-only POST wired',()=>ui.includes('/sub_categories/categories')],
 ['activity dependent GET wired',()=>ui.includes('/activities/coreactivity/')],
 ['item-type dependent GET wired',()=>ui.includes('/item_category/getitemtype/')],
 ['company query retains private-record predicates',()=>!!bulk116CompanyList('http://localhost/v2/api/products/companies?is_delete=0&status=1&is_seller=1')],
 ['unimplemented buyer-interest company filters remain fail-closed',()=>bulk116CompanyList('http://localhost/v2/api/products/companies?status=1&item_category=1')===null],
];let passed=0;for(const [label,fn] of checks){const ok=Boolean(fn());console.log((ok?'MATCH ':'DIFF ')+label);if(ok)passed++}
console.log('BULK227 STATIC: MATCH='+passed+' DIFF='+(checks.length-passed)+' TOTAL='+checks.length+'; buyer-interest company filtering NOT implemented, no live parity claim');if(passed!==checks.length)process.exitCode=1;
