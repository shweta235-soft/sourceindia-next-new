// Static wiring comparison only, NOT authenticated or Express live response parity.
import {readFileSync} from 'node:fs';
const read=(n)=>readFileSync(`src/app/admin/${n}/route.ts`,'utf8');
const checks=[
 ['Enquiry dashboard native grid',/bulk179Enquiries\(nativeRequest, "grid"\)/,'enquiry-data'],
 ['Management roles native grid',/getGrid\(nativeReq, "roles"\)/,'management-data'],
 ['Buyer detail native getter',/bulk168Read\(nativeReq, "detail", id\)/,'member-data'],
 ['Seller detail native getter',/bulk170SellerGet\(nativeReq, "detail", id\)/,'member-data'],
];
let match=0,diff=0;
for(const [name,rule,file] of checks){const ok=rule.test(read(file));console.log(`${ok?'MATCH':'DIFF'} ${name}`);ok?match++:diff++;}
for(const x of ['Enquiry detail/open-detail/buyer grid','Roles export and Sub Admin list','Shortcut Menu'])console.log(`SKIP ${x}: authenticated native response parity not established`);
console.log(`BULK214 STATIC WIRING MATCH=${match} DIFF=${diff} SKIP=3; NOT live authenticated response parity.`);
if(diff)process.exitCode=1;
