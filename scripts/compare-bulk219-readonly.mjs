/** Structural wiring review only. No HTTP calls, credentials, or writes. */
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const read=f=>readFileSync(join(process.cwd(),f),'utf8');
const s=read('src/app/admin/submission-data/route.ts');
const h=read('src/lib/localBulk219AdminReads.ts');
const u=read('src/app/admin/user-history-data/route.ts');
const checks=[
 ['Contacts native grid',s.includes('bulk219SubmissionRead(request, path)')&&h.includes('gridContacts(')],
 ['Contacts native export',h.includes('listContacts(')&&h.includes("action==='export'")],
 ['Emails native grid',h.includes('emailsServerSide(')],
 ['Emails native detail',h.includes('getEmail(')],
 ['Membership native grid',h.includes('membershipPlanServerSide(')],
 ['Membership native detail',h.includes('getMembershipPlan(')],
 ['Membership native export',h.includes('listMembershipPlans(')],
 ['Signed Admin and native rollback',h.includes('readAdminSession(')&&h.includes('SOURCEINDIA_BULK219_LEGACY_READS')],
 ['Existing legacy fallback preserved',s.includes('NEXT_PUBLIC_API_BASE_URL')&&s.includes('fetch(`${base}/${path}`')]
];
let match=0,diff=0;
for(const [label,ok] of checks){console.log(`${ok?'MATCH':'DIFF'} ${label}`);ok?match++:diff++;}
console.log('SKIP User History grid: nested location/steps authenticated parity not established');
console.log(`BULK219 STATIC WIRING: MATCH=${match} DIFF=${diff} SKIP=1; NOT authenticated or Express parity.`);
if(diff)process.exitCode=1;
