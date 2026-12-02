// Static contract wiring check only; does NOT assert authenticated or Express response parity.
import {readFileSync} from 'node:fs';
const read=(p)=>readFileSync(p,'utf8');
const checks=[
 ['Support tickets native grid','src/app/admin/support-data/route.ts','ticketGrid(nativeRequest())'],
 ['Support ticket detail native','src/app/admin/support-data/route.ts','ticketDetail(nativeRequest()'],
 ['Support categories native','src/app/admin/support-data/route.ts','getCategoryGrid(nativeRequest())'],
 ['Submissions registration native grid','src/app/admin/submission-data/route.ts','registrationsServerSide(new NextRequest'],
 ['User History native export','src/app/admin/user-history-data/route.ts','bulk182Users(new NextRequest'],
 ['Site settings private bearer preserved','src/app/admin/site-settings-data/route.ts','SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN'],
];
let match=0,diff=0;
for(const [name,p,needle] of checks){const src=read(p);if(src.includes(needle)){match++;console.log('MATCH '+name)}else{diff++;console.log('DIFF '+name)}}
const skipped=['Support tickets authorized role/parity','Registrations export deleted filter','User History grid nested field parity','Site settings private token provisioning','All authenticated live response comparisons'];
for(const name of skipped)console.log('SKIP '+name);
console.log(`BULK217 STATIC WIRING MATCH=${match} DIFF=${diff} SKIP=${skipped.length}; NOT authenticated/live response parity.`);
if(diff)process.exitCode=1;
