/** BULK224 static wiring review, not actual authorized response parity. */
import {readFileSync} from 'node:fs';
const paths=["src/app/admin/circular-data/route.ts","src/app/admin/enquiry-data/route.ts","src/app/admin/mail-history-data/route.ts","src/app/admin/management-data/route.ts","src/app/admin/member-data/route.ts","src/app/admin/menu-data/route.ts","src/app/admin/report-data/route.ts","src/app/admin/site-settings-data/route.ts","src/app/admin/submission-data/route.ts","src/app/admin/support-data/route.ts","src/app/admin/user-history-data/route.ts"];
const helper=readFileSync('src/lib/localBulk224NativeAdminGet.ts','utf8');
let good=0,bad=0;
function check(label,condition){if(condition){console.log('MATCH '+label);good++;}else{console.log('DIFF '+label);bad++;}}
for(const file of paths){const source=readFileSync(file,'utf8');
 check(file+' signed guard',/readAdminSession\s*\(/.test(source));
 check(file+' no remote API base',!source.includes('NEXT_PUBLIC_API_BASE_URL'));
}
check('native GET helper has no fetch or bridge',!/\bfetch\s*\(|legacyExpressBridgeRequest|localLegacyExpressBridge/.test(helper));
check('native GET helper has query/path validation',helper.includes('Invalid native GET path')&&helper.includes('Native GET endpoint not registered'));
console.log('BULK224 STATIC: MATCH='+good+' DIFF='+bad+'; authenticated and complete action parity NOT VERIFIED.');
console.log('SKIP Native handler coverage of every Admin action at runtime');
console.log('SKIP Signed Admin data/list/export response parity');
console.log('SKIP Production DB integration, auth permissions and media');
console.log('SKIP Legacy bridge default-deny (BULK225)');
if(bad)process.exitCode=1;
