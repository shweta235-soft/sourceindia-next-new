// Static read-route wiring comparison only: no HTTP, DB, cookies, remote or write actions.
import {readFileSync} from 'node:fs';
const read=(p)=>readFileSync(p,'utf8');
const checks=[
 ['apiFetch browser native same-origin', () => read('src/lib/api.ts').includes('const nativeApiPath = "/v2/api";') && read('src/lib/api.ts').includes(': nativeApiPath;')],
 ['Admin session local signed cookie', () => read('src/lib/adminSession.ts').includes('timingSafeEqual') && read('src/lib/adminSession.ts').includes('readAdminSession')],
 ['Home settings native getHome', () => read('src/app/admin/home-settings-data/route.ts').includes('await getHome()') && read('src/lib/localBulk136Settings.ts').includes('export async function getHome')],
 ['Circular history already uses local native handler', () => read('src/app/admin/circular-data/route.ts').includes('newsletterHistoriesServerSide')],
];
let match=0,diff=0;
for(const [name,fn] of checks){let ok=false;try{ok=fn()}catch{};console.log(`${ok?'MATCH':'DIFF'} ${name}`);ok?match++:diff++;}
const skipped=['enquiry-data','mail-history-data','management-data','member-data','menu-data','report-data'];
for(const name of skipped)console.log(`SKIP ${name}: authenticated action-to-native mapping not established yet`);
console.log(`BULK210 STATIC READ WIRING: MATCH=${match} DIFF=${diff} SKIP=${skipped.length}; not live response parity.`);
if(diff)process.exitCode=1;
