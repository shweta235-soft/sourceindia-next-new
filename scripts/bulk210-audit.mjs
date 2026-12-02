import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const files=['src/lib/api.ts','src/lib/adminSession.ts',...['circular','enquiry','home-settings','mail-history','management','member','menu','report'].map(x=>`src/app/admin/${x}-data/route.ts`)];
function sha(buf){return createHash('sha256').update(buf).digest('hex');}
const data=files.map(path=>{const txt=readFileSync(path,'utf8');return {path,sha256:sha(txt),remoteBaseReferences:(txt.match(/NEXT_PUBLIC_API_BASE_URL/g)||[]).length,hasAdminGuard:txt.includes('readAdminSession'),nativeReferences:(txt.match(/(?:\/v2\/api\/|localBulk\d+|await getHome\(\))/g)||[]).length,serverFetches:(txt.match(/\bfetch\(/g)||[]).length,needsFurtherMapping: path.includes('/admin/')&&txt.includes('NEXT_PUBLIC_API_BASE_URL')};});
const untouched=['src/lib/asset.ts','src/lib/localBulk121TicketWriteBridge.ts','src/lib/localLegacyExpressBridge.ts'].map(path=>({path,exists:existsSync(path),sha256:existsSync(path)?sha(readFileSync(path)):null}));
const report={batch:'BULK210',mode:'staged native cutover plus ten-file audit',totalFiles:files.length,files:data,untouched,notes:[
 'src/lib/adminSession.ts is a signed local cookie helper; no network cutover is needed.',
 'Browser apiFetch uses /v2/api; SSR apiFetch is still compatibility-mode until SOURCEINDIA_NEXT_ORIGIN is set.',
 'Home settings admin adapter directly calls native getHome(), retaining admin-cookie validation and field projection.',
 'Other admin adapters require individual action-to-handler mapping and authenticated parity; not claimed migrated.',
 'Circular action=history already uses newsletterHistoriesServerSide; prior 502 needs authorized runtime diagnosis; no automatic fix claimed.',
 'No writes, emails, uploads or original React/database changes.'
]};
mkdirSync('migration/reports',{recursive:true});
writeFileSync('migration/reports/bulk210-frontend-dependency-audit.json',JSON.stringify(report,null,2)+'\n');
const lines=['# BULK210 Frontend Dependency Audit','','10-file batch: 2 lib files + 8 admin data routes.','', '| File | Legacy base refs | Native refs | Status |','|---|---:|---:|---|',...data.map(r=>`| \`${r.path}\` | ${r.remoteBaseReferences} | ${r.nativeReferences} | ${r.needsFurtherMapping?'Needs action mapping':'Reviewed'} |`),'',...report.notes.map(x=>'- '+x),'','Untouched protection hashes:',...untouched.map(x=>`- \`${x.path}\`: ${x.sha256??'missing'}`)];
writeFileSync('migration/reports/bulk210-frontend-dependency-audit.md',lines.join('\n')+'\n');
console.log(`BULK210 FRONTEND AUDIT: files=${data.length} outstanding_remote_adapters=${data.filter(x=>x.needsFurtherMapping).length}`);
console.log('Reports: migration/reports/bulk210-frontend-dependency-audit.{json,md}');
