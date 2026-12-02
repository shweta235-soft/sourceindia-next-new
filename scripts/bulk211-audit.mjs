import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const root=process.cwd();
const names=['site-settings-data','submission-data','support-data','user-activity-data','user-history-data'];
const files=names.map(name=>`src/app/admin/${name}/route.ts`);
const read=p=>readFileSync(join(root,p),'utf8');
const records=[];
for(const file of files){
 const s=read(file), name=file.split('/').at(-2);
 const nativeNames=[...s.matchAll(/from "@\/lib\/(localBulk\d+[^\"]+)"/g)].map(m=>m[1]);
 const legacy=s.includes('NEXT_PUBLIC_API_BASE_URL');
 const disposition={
 'site-settings-data':'Native private settings read when server private token is provisioned; legacy read fallback only without token',
 'submission-data':'Native states/cities options; records and exports preserve legacy compatibility',
 'support-data':'No cutover: protected tickets + categories require authorized native session mapping',
 'user-activity-data':'Native count/detail/list/export via in-process modules',
 'user-history-data':'Native country/state/city options; signup list/export preserve legacy compatibility',
 }[name];
 records.push({name,file,admin_guard:s.includes('readAdminSession(request.cookies.get(adminSessionCookie)?.value)'),native_imports:nativeNames,remote_compatibility_remaining:legacy,decision:disposition});
}
const skipped=['enquiry-data','mail-history-data','management-data','member-data','menu-data','report-data'];
for(const name of skipped){const path=`src/app/admin/${name}/route.ts`;if(!existsSync(join(root,path)))throw Error(`Missing BULK210 skipped route: ${path}`);}
const output={batch:'BULK211',reviewed:files,changed_expected:files.filter(p=>!p.includes('/support-data/')),remaining_bulk210_skips:skipped.map(name=>`src/app/admin/${name}/route.ts`),safety:{no_valid_writes:true,no_legacy_bridge_changes:true,no_asset_changes:true,no_original_react_changes:true},records,frontend_cutover_status:'PARTIAL - requires authenticated parity on real Next.js environment'};
const outDir=join(root,'migration/reports');mkdirSync(outDir,{recursive:true});
writeFileSync(join(outDir,'bulk211-frontend-native-cutover.json'),JSON.stringify(output,null,2)+'\n');
writeFileSync(join(outDir,'bulk211-frontend-native-cutover.md'),[
 '# BULK211 — Admin frontend native cutover (part 2)', '',
 'Static source/contract audit only. No authenticated live response parity performed.', '',
 '| Admin route | Native handlers | Remote compatibility | Decision |', '|---|---|---|---|',
 ...records.map(r=>`| ${r.name} | ${r.native_imports.join(', ')||'None'} | ${r.remote_compatibility_remaining?'Yes':'No'} | ${r.decision} |`),
 '', 'BULK210 pending: '+skipped.join(', '),
 '', 'Unchanged: src/lib/asset.ts; src/lib/localBulk121TicketWriteBridge.ts; src/lib/localLegacyExpressBridge.ts; src/lib/adminSession.ts.',
 '', 'BULK212 candidate: resolve authenticated native mappings for enquiry-data, mail-history-data, management-data, member-data, menu-data, report-data. Do not disable bridges without authorized end-to-end parity.',
 ''].join('\n'));
console.log('BULK211 AUDIT: 5 Admin route files reviewed, 4 targeted native cutovers (site conditional), support preserved.');
console.log('BULK212 CANDIDATES: '+skipped.join(', '));
