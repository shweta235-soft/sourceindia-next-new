import {readFileSync,existsSync} from 'node:fs';
const get=f=>existsSync(f)?readFileSync(f,'utf8'):'';
const checks=[
 ['Account seven native direct route wiring',()=>['change-password','enquiries','enquiry-directory','lead-inbox','products','session','sourcing-interest'].every(n=>get(`src/app/api/account/${n}/route.ts`).includes('nativeAccountRequest(request,')&&!get(`src/app/api/account/${n}/route.ts`).includes('NEXT_PUBLIC_API_BASE_URL'))],
 ['Account auth request headers retained',()=>get('src/lib/localBulk222NativeAccount.ts').includes("'authorization'")],
 ['Client modals same-origin browser API',()=>['ProductEnquiryModal.tsx','ProductReviewModal.tsx'].every(n=>get('src/components/products/'+n).includes('nativeBrowserApiPath'))&&get('src/components/public/CompanyEnquiryModal.tsx').includes('nativeBrowserApiPath')],
 ['Profile form-data upload same-origin',()=>get('src/lib/accountEdit.ts').includes('nativeBrowserApiPath')],
 ['Source handler inventory excludes bridge',()=>!/legacyExpressBridgeRequest|compat-app\.cjs/.test(get('src/lib/localBulk222NativeAccount.ts'))],
 ['Native missing handlers fail-closed',()=>get('src/lib/localBulk222NativeAccount.ts').includes('Native API handler not registered')],
 ['QA auth and writes gating preserved',()=>get('src/lib/localBulk183UsersCore.ts').includes('BULK183_WRITES_ENABLED')],
 ['Shared legacy fallback untouched (for BULK225)',()=>get('src/lib/localLegacyExpressBridge.ts').includes('SOURCEINDIA_LEGACY_COMPAT_WRITES')],
];
let match=0;
for(const [label,fn] of checks){const ok=fn();console.log(`${ok?'MATCH':'DIFF'} ${label}`);if(ok)match++;}
const skip=['Authenticated buyer/seller response and list count parity','Authorized QA writes and upload behavior','Production database integration','Entire frontend bridge-off verification (BULK223-BULK225)'];
for(const s of skip)console.log('SKIP '+s);
console.log(`BULK222 STATIC WIRING: MATCH=${match} DIFF=${checks.length-match} SKIP=${skip.length}; NOT authenticated parity`);
if(match!==checks.length)process.exitCode=1;
