// Static read wiring audit only: no external network, no DB writes, no credentials.
import {readFileSync} from 'node:fs';
const paths=['src/app/admin/enquiry-data/route.ts','src/app/admin/management-data/route.ts'];
const [enquiry,management]=paths.map(p=>readFileSync(p,'utf8'));
const cases=[
 ['Enquiry composite detail',enquiry,['bulk216EnquiryDetail(request, number)','bulk181Read(request, number, "previous")','bulk180Read(nativeRequest, "messages")']],
 ['Open enquiry detail',enquiry,['bulk216OpenDetail(request, id)','bulk178OpenEnquiry(request, "detail", id)','bulk178OpenEnquiry(nativeRequest, "messages")']],
 ['Roles export joined category',management,['bulk216RolesExport','tc.name AS category_name','localAccountDatabase()']],
 ['Sub Admin grid address merge',management,['bulk216SubAdminGrid','subAdminGrid(request)','listSubAdmin(request)','address:addresses.get(String(row.id))']],
];
let match=0,diff=0;
for(const [name,text,needles] of cases){const ok=needles.every(n=>text.includes(n));console.log(`${ok?'MATCH':'DIFF'} ${name}`);if(ok)match++;else diff++;}
for(const name of ['Enquiry detail','Open enquiry detail','Roles export','Sub Admin list']) console.log(`SKIP ${name} authenticated/live response parity not verified`);
console.log(`BULK216 STATIC WIRING MATCH=${match} DIFF=${diff} SKIP=4; NOT live authenticated parity.`);
if(diff)process.exitCode=1;
