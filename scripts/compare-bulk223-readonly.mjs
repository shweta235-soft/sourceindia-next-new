/** BULK223 code-only compare; never executes authenticated writes or reads DB. */
import {readFileSync} from 'node:fs';
const file=(p)=>readFileSync(p,'utf8');
const pairs=[
['Admin cookie and native login',file('src/app/api/admin-session/route.ts').includes('BULK223_NATIVE_ADMIN_SESSION')],
['Native settings safe allowlist',file('src/app/api/site-settings/route.ts').includes('BULK223_NATIVE_PUBLIC_SETTINGS')],
['Read-only ticket tracking route',file('src/app/api/support/track/route.ts').includes('BULK223_NATIVE_TICKET_TRACKING')],
['Bound ticket DB reads, no token response',file('src/lib/localBulk223PublicTicketTracking.ts').includes('WHERE t.ticket_id=? AND LOWER(t.email)=?')],
['Server explicit native origin',file('src/lib/api.ts').includes('BULK223_NATIVE_API_ORIGIN')],
['Browser fixed same origin',file('src/lib/api.ts').includes('typeof window === "undefined"')],
['Signed admin proxy boundary',file('src/proxy.ts').includes('BULK223_ADMIN_PROXY_REVIEW')],
['Unmodified native QA ticket gates',file('src/lib/localBulk122TicketNative.ts').includes('ticketQaGate')],
];
let pass=0;
for(const [name,match] of pairs){console.log((match?'MATCH ':'DIFF ')+name);if(match)pass++;}
console.log(`BULK223 STATIC WIRING: MATCH=${pass} DIFF=${pairs.length-pass} SKIP=4; not live authenticated or DB parity.`);
console.log('SKIP Authenticated admin login and signed-cookie browser flow');
console.log('SKIP Public ticket real-data/reply/attachment parity');
console.log('SKIP Runtime SOURCEINDIA_NEXT_ORIGIN configuration validation');
console.log('SKIP Express-free full app audit (BULK224-BULK225)');
if(pass!==pairs.length)process.exitCode=1;
