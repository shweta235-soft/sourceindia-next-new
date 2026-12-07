/** BULK232 repair: static-only 2-action review, no credentials or DB reads. */
import {readFileSync} from 'node:fs';
const rd=p=>readFileSync(p,'utf8');
const reports=rd('src/lib/adminReports.ts');
const adapter=rd('src/app/admin/site-settings-data/route.ts');
const native=rd('src/lib/localBulk136Settings.ts');
let match=0,diff=0;
function check(label,ok){console.log(`${ok?'MATCH':'DIFF'} ${label}`);if(ok)match++;else diff++;}
check('countries source mapped to native location/countries',/countries:\s*\{\s*path:\s*['"]location\/countries/.test(reports));
check('countries options return id/name',/countries:\s*\{[^\n]*fields:\s*\[['"]id['"],\s*['"]name['"]\]/.test(reports));
check('Admin settings signed cookie guard',/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)/.test(adapter));
check('native signed Admin settings reader used for missing private bearer',/await getSiteForSignedAdmin\(request\)/.test(adapter));
check('public private bearer requirement retained',/function readGate/.test(native)&&/export async function getSite\(req:NextRequest\)\{if\(!readGate\(req\)\)/.test(native));
check('server-only Admin settings reader has its own session check',/getSiteForSignedAdmin[\s\S]*?readAdminSession/.test(native));
check('Admin response remains private no-store',/Cache-Control[^\n]*private, no-store/.test(adapter));
check('no remote Express fetch in either affected adapter',!/(NEXT_PUBLIC_API_BASE_URL|\bfetch\s*\()/i.test(adapter)&&!/(NEXT_PUBLIC_API_BASE_URL|\bfetch\s*\()/i.test(rd('src/app/admin/report-data/route.ts')));
console.log(`BULK232 REPAIR STATIC: MATCH=${match} DIFF=${diff} TOTAL=${match+diff}; authenticated parity still requires live test`);if(diff)process.exitCode=1;