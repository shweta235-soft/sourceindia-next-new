// Static source wiring only. NOT authenticated/Express parity.
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const checks=[
 ['Registration export deleted filter','src/lib/localBulk218AdminReads.ts','WHERE r.is_delete = ?'],
 ['Registration export native invocation','src/app/admin/submission-data/route.ts','bulk218RegistrationExport(new NextRequest'],
 ['Support buyers native options','src/app/admin/support-data/route.ts','bulk168Read(nativeRequest(), "list")'],
 ['Support tickets native export','src/app/admin/support-data/route.ts','bulk218TicketExport(nativeRequest())'],
 ['Support ticket categories native preserved','src/app/admin/support-data/route.ts','getCategories()'],
 ['Support legacy rollback preserved','src/app/admin/support-data/route.ts','SOURCEINDIA_BULK217_LEGACY_READS'],
];
let match=0,diff=0;for(const [name,path,needle] of checks){if(read(path).includes(needle)){match++;console.log('MATCH '+name);}else{diff++;console.log('DIFF '+name);}}
const skip=['User History grid nested location and step filters','Contacts native response mapping','Emails native response mapping','Membership Plan native response mapping','Authenticated ticket export scope and response parity','Authenticated registration export parity','Express parity'];
for(const item of skip)console.log('SKIP '+item);
console.log(`BULK218 STATIC WIRING: MATCH=${match} DIFF=${diff} SKIP=${skip.length}; NOT live response parity.`);
if(diff)process.exitCode=1;
