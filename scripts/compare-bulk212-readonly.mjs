import {readFileSync} from 'node:fs';
const r=n=>readFileSync(`src/app/admin/${n}/route.ts`,'utf8');
let match=0,diff=0,skip=0;
for(const [n,which] of [['member-data','bulk170SellerGet(nativeReq, "with-messages")'],['member-data','bulk168Read(nativeReq, "get-buyer-sourcing-interests")']]){
 if(r(n).includes(which)){match++;console.log(`MATCH ${n} native ${which}`);}else{diff++;console.log(`DIFF ${n} missing ${which}`);}
}
for(const n of ['enquiry-data','mail-history-data','management-data','menu-data','report-data']){
 if(r(n).includes('NEXT_PUBLIC_API_BASE_URL')){skip++;console.log(`SKIP ${n}: per-action authenticated native parity not established; legacy fallback retained`);}
 else {diff++;console.log(`DIFF ${n}: remote fallback contract changed unexpectedly`);}
}
console.log(`BULK212 STATIC READ WIRING: MATCH=${match} DIFF=${diff} SKIP=${skip}. NOT authenticated or Express response parity.`);if(diff)process.exitCode=1;
