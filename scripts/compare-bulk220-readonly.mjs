import {readFileSync} from 'node:fs';
const hist=readFileSync('src/app/admin/user-history-data/route.ts','utf8');
const submit=readFileSync('src/app/admin/submission-data/route.ts','utf8');
const helper=readFileSync('src/lib/localBulk219AdminReads.ts','utf8');
const checks=[
 ['User History default grid native',hist.includes('const nativeHistoryList =')&&hist.includes('bulk182Users(new NextRequest')],
 ['History native response shape',hist.includes('steps: row.step')&&hist.includes('state_data: row.state_name')&&hist.includes('city_data: row.city_name')],
 ['History step-filter and sort fallback',hist.includes('params.get("sortBy") !== "steps"')&&hist.includes('!(params.get("mail_type") ?? "").trim()')&&hist.includes('fetch(`${base}/${path}`')],
 ['Contacts native grid/export',helper.includes('gridContacts')&&helper.includes('listContacts')],
 ['Emails native grid/detail',helper.includes('emailsServerSide')&&helper.includes('getEmail')],
 ['Membership native grid/detail/export',helper.includes('membershipPlanServerSide')&&helper.includes('getMembershipPlan')&&helper.includes('listMembershipPlans')],
 ['Admin session and rollback',hist.includes('readAdminSession(')&&hist.includes('SOURCEINDIA_BULK220_LEGACY_READS')&&helper.includes('SOURCEINDIA_BULK219_LEGACY_READS')],
 ['Submissions still wired to BULK219',submit.includes('bulk219SubmissionRead')],
];
let match=0,diff=0;
for(const [name,pass] of checks){console.log(`${pass?'MATCH':'DIFF'} ${name}`);if(pass)match++;else diff++;}
for(const label of ['User History mail_type-filtered list live parity','User History step sorting live parity','Contacts Emails Membership authenticated response parity','Express-vs-Next live parity']) console.log('SKIP '+label);
console.log(`BULK220 STATIC READ WIRING: MATCH=${match} DIFF=${diff} SKIP=4; NOT live authenticated or Express parity.`);
process.exitCode=diff?1:0;
