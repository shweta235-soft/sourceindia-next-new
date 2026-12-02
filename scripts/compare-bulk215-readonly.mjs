import {readFileSync} from 'node:fs';
const get=path=>readFileSync(path,'utf8');
const e=get('src/app/admin/enquiry-data/route.ts');
const m=get('src/app/admin/menu-data/route.ts');
const checks=[
 ['Buyer list native token-gated read',e.includes('buyerEnquiryList(nativeReq, "admin")')&&e.includes('SOURCEINDIA_ADMIN_READ_API_TOKEN')],
 ['Shortcut list native read',m.includes('listShortcuts(request)')&&m.includes('bulk215Shortcut')],
];
let match=0,diff=0;
for(const [label,ok] of checks){console.log(`${ok?'MATCH':'DIFF'} ${label}`);ok?match++:diff++;}
const deferred=[
 'Enquiry detail: messages/previous/next composite contract',
 'Open enquiry detail: multi-read messages composite contract',
 'Roles export: native role list omits joined category_name',
 'Sub Admin list: native grid lacks address field expected by UI adapter',
];
for(const item of deferred)console.log('SKIP '+item+'; legacy GET fallback retained');
console.log(`BULK215 STATIC READ WIRING MATCH=${match} DIFF=${diff} SKIP=${deferred.length}; NOT authenticated/live parity.`);
if(diff)process.exitCode=1;
