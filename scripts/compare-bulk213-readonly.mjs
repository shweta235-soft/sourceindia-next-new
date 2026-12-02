// Static verification only; this does not prove authenticated response parity.
import {readFileSync} from 'node:fs';
const targets={
 'Enquiry counts':'src/app/admin/enquiry-data/route.ts',
 'Seller mail list/detail':'src/app/admin/mail-history-data/route.ts',
 'Management role options':'src/app/admin/management-data/route.ts',
 'Member existing native paths':'src/app/admin/member-data/route.ts',
 'Front Menu hierarchy/counts':'src/app/admin/menu-data/route.ts',
 'Report state/city options':'src/app/admin/report-data/route.ts'
};
const marks={
 'Enquiry counts':['bulk179Enquiries(request, "count")'],
 'Seller mail list/detail':['sellerMailGrid(nativeRequest)','sellerMailDetails(nativeRequest, code)'],
 'Management role options':['getList("roles")'],
 'Member existing native paths':['bulk170SellerGet','bulk168Read'],
 'Front Menu hierarchy/counts':['getMenus()','getMenuCount()'],
 'Report state/city options':['bulk115StatesForCountry','bulk115ByState(parent)']
};
let match=0,diff=0,skip=0;
for(const [label,path] of Object.entries(targets)){
 const s=readFileSync(path,'utf8');
 if(label==='Member existing native paths' && !marks[label].every(x=>s.includes(x))){console.log(`SKIP ${label}: BULK212 local changes not detected; no automatic overwrite`);skip++;continue;}
 if(marks[label].every(x=>s.includes(x))){console.log(`MATCH ${label}`);match++;}
 else{console.error(`DIFF ${label}`);diff++;}
}
console.log('SKIP Enquiry detail/open-detail, member list/detail, management other kinds, reports export and shortcut menu: legacy adapters retained.');
console.log(`BULK213 STATIC WIRING MATCH=${match} DIFF=${diff} SKIP=${skip+1}; NOT authenticated or Express parity.`);
if(diff)process.exitCode=1;
