import { readFileSync } from 'node:fs';
const file=name=>readFileSync(`src/app/admin/${name}/route.ts`,'utf8');
const matches=[
 ['Site settings token-gated native', file('site-settings-data').includes('await getSite(nativeRequest)') && file('site-settings-data').includes('SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN')],
 ['Submission states/cities native', file('submission-data').includes('bulk115AllLocations("states")') && file('submission-data').includes('bulk115ByState(')],
 ['User Activity four reads native', ['countUserActivity()','listUserActivity()','userActivityByUser(','userActivityServerSide('].every(s=>file('user-activity-data').includes(s))],
 ['User History location options native', ['bulk115AllLocations("countries")','bulk115StatesForCountry(','bulk115ByState('].every(s=>file('user-history-data').includes(s))],
 ['Support existing adapter retained', file('support-data').includes('NEXT_PUBLIC_API_BASE_URL')],
];
let m=0,d=0;for(const [name,ok] of matches){console.log(`${ok?'MATCH':'DIFF'} ${name}`);ok?m++:d++;}
const skips=['BULK210 enquiry-data','BULK210 mail-history-data','BULK210 management-data','BULK210 member-data','BULK210 menu-data','BULK210 report-data','Support authenticated native ticket read','User History signup list/export','Submission records list/export','Site Settings private token may need configuration'];
for(const s of skips) console.log('SKIP '+s);
console.log(`BULK211 STATIC WIRING MATCH=${m} DIFF=${d} SKIP=${skips.length}; NOT authenticated/live response parity.`);
if(d)process.exitCode=1;
