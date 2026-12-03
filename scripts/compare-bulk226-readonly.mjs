import {readFileSync} from 'node:fs';
import {bulk116CompanyList} from '../src/lib/localBulk116ProductsContracts.mjs';
const read=x=>readFileSync(x,'utf8');
const checks=[
 ['categories valid native GET request',()=>read('src/components/public/CategoriesPage.tsx').includes('/categories/category-item?is_delete=0&status=1&is_home=0')],
 ['seller GET filter accepted',()=>Boolean(bulk116CompanyList('http://localhost/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_seller=1'))],
 ['buyer GET filter accepted',()=>Boolean(bulk116CompanyList('http://localhost/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_seller=0'))],
 ['trading GET filter accepted',()=>Boolean(bulk116CompanyList('http://localhost/v2/api/products/companies?is_delete=0&status=1&limit=12&page=1&is_trading=1'))],
 ['nonpublic statuses rejected',()=>bulk116CompanyList('http://localhost/v2/api/products/companies?status=0')===null],
 ['public categories route native',()=>read('src/app/v2/api/categories/category-item/route.ts').includes('categoryHierarchy')],
 ['public companies route native',()=>read('src/app/v2/api/products/companies/route.ts').includes('bulk116Companies')],
 ['shared browser api uses same origin',()=>read('src/lib/api.ts').includes('nativeApiPath')&&read('src/lib/api.ts').includes('typeof window')],
];let pass=0;
for(const [label,fn] of checks){const ok=fn();console.log((ok?'MATCH ':'DIFF ')+label);if(ok)pass++}
console.log('BULK226 STATIC: MATCH='+pass+' DIFF='+(checks.length-pass)+' TOTAL='+checks.length+'; no authenticated/database parity');
if(pass!==checks.length)process.exitCode=1;
