/** BULK232 static-only native inventory summary; no live parity claims. */
import {readFileSync} from 'node:fs';
import {cases} from './bulk232-response-contracts.mjs';
const helper=readFileSync('src/lib/localBulk224NativeAdminGet.ts','utf8');
let match=0,diff=0;
const check=(label,value)=>{if(value){match++;console.log('MATCH '+label);}else{diff++;console.log('DIFF '+label);}};
for(const c of cases){
 const file='src/app/admin/'+c.path.split('/')[2].split('?')[0]+'/route.ts';const src=readFileSync(file,'utf8');
 check(c.key+' signed Admin guard',src.includes('readAdminSession')&&src.includes('adminSessionCookie'));
 check(c.key+' remote base removed',!src.includes('NEXT_PUBLIC_API_BASE_URL')&&!/\bfetch\s*\(/.test(src));
}
check('native dispatcher has no remote fetch',!/\bfetch\s*\(|legacyExpressBridgeRequest/.test(helper));
check('bridge default deny',readFileSync('src/app/v2/api/[...legacy]/route.ts','utf8').includes('SOURCEINDIA_LEGACY_BRIDGE_ENABLED'));
console.log(`BULK232 STATIC: MATCH=${match} DIFF=${diff} TOTAL=${match+diff}`);
console.log('SKIP signed Admin response shapes until -RunAuthenticated is executed');
console.log('SKIP all detail/export/filter combinations beyond the 11 GET baseline requests');
console.log('SKIP isolated QA writes, uploads, role-scope matrix and browser rendering');
if(diff)process.exitCode=1;