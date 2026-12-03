import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const R='src/app/admin/user-history-data/route.ts';
const H='src/lib/localBulk182Users.ts';
const V='src/lib/adminUserHistory.ts';
const S='src/lib/localBulk170Sellers.ts';
const B='src/lib/localBulk168Buyers.ts';
const F='src/lib/localBulk221HistoryFilter.ts';
const must=(pass,msg)=>{if(!pass)throw Error('BULK221 SAFE STOP: '+msg)};
const files=[R,H,V,S,B];
for(const f of files)must(existsSync(f),'required source missing: '+f);
const original=Object.fromEntries(files.map(f=>[f,readFileSync(f,'utf8')]));
const norm=s=>s.replace(/\r\n/g,'\n');
const beforeR=norm(original[R]), beforeH=norm(original[H]);
const enumSrc=original[V];
const keys=['active_seller','inactive_seller','not_completed_seller','not_approve_seller','delete_seller','active_buyer','inactive_buyer','not_approve_buyer','delete_buyer'];
for(const k of keys)must(enumSrc.includes('"'+k+'"'),'history dropdown source mismatch '+k);
for(const col of ['is_seller','is_delete','status','is_complete','is_approve','member_role'])must(original[S].includes('u.'+col),'seller SQL contract missing '+col);
for(const col of ['is_seller','is_delete','status','is_complete','is_approve'])must(original[B].includes('u.'+col),'buyer SQL contract missing '+col);
must(beforeR.includes('readAdminSession(')&&beforeR.includes('bulk182Users('),'signed admin/native handler required');
must(beforeH.includes('const joinedFields=')&&beforeH.includes('function serverFilters('),'native SQL handler changed');

const pageCandidates=[];
function scan(dir){if(!existsSync(dir))return;for(const d of readdirSync(dir,{withFileTypes:true})){
  const p=join(dir,d.name);if(d.isDirectory()&&!['node_modules','.next'].includes(d.name))scan(p);
  else if(d.isFile()&&/\.(tsx|jsx|ts|js)$/.test(d.name)&&!p.endsWith('user-history-data'+sep+'route.ts')){
    const text=readFileSync(p,'utf8');if(/getUserHistoryData|userHistorySteps|mail_type|User History/i.test(text)){
      const signals=['getUserHistoryData','userHistorySteps','mail_type','steps','status','is_approve','is_delete','role']
        .filter(x=>text.includes(x));
      const evidence=text.split(/\r?\n/).map((line,i)=>({line:i+1,text:line.trim().slice(0,180)})).filter(x=>/getUserHistoryData|userHistorySteps|mail_type|sortBy|steps|is_approve|is_delete/.test(x.text)).slice(0,30);
      pageCandidates.push({path:p.replaceAll('\\','/'),signals,evidence});
    }
  }
}}
// Pages may re-export or call a shared helper indirectly; do not require a direct TSX import.
// Inspect all src/ paths and report whether a page could actually be linked.
scan('src');
const adminPageVerified=pageCandidates.some(x=>
  /\.(tsx|jsx)$/.test(x.path) &&
  /(^|\/)(app\/admin|admin|components\/admin)(\/|$)/i.test(x.path) &&
  (x.signals.includes('getUserHistoryData') || x.signals.includes('userHistorySteps')));
const sharedUiHelperVerified=pageCandidates.some(x=>
  x.path==='src/lib/adminUserHistory.ts' &&
  x.signals.includes('getUserHistoryData') && x.signals.includes('userHistorySteps'));
must(sharedUiHelperVerified,
  'Shared User History UI helper could not be verified in src/lib/adminUserHistory.ts; no edits');
if(!adminPageVerified){
  console.warn('BULK221 NOTE: direct Admin TSX/JSX linkage not confirmed; dropdown contract checked in shared UI helper and route; report records this limitation.');
}

function one(s,oldText,newText,name){
  const number=s.split(oldText).length-1;
  must(number===1,`expected exactly one ${name}; observed ${number}`);
  return s.replace(oldText,newText);
}
let r=beforeR, h=beforeH;
const isApplied=r.includes('BULK221 native all User History filters')&&h.includes('bulk221HistoryPredicate');
if(!isApplied){
  must(!r.includes('BULK221 native all User History filters')&&!h.includes('bulk221HistoryPredicate'),'partial BULK221 state detected');
  r=one(r,'path.startsWith("signup/server-side?") &&\n         !request.nextUrl.searchParams.get("mail_type") &&\n         request.nextUrl.searchParams.get("sortBy") !== "steps")',
    'path.startsWith("signup/server-side?"))','native history read selection');
  r=one(r,'  process.env.SOURCEINDIA_BULK220_LEGACY_READS !== "1" &&\n  !(params.get("mail_type") ?? "").trim() &&\n  params.get("sortBy") !== "steps";',
    '  process.env.SOURCEINDIA_BULK220_LEGACY_READS !== "1"; // BULK221 native all User History filters','history list gate');
  r=one(r,'"state_data", "city_data", "status", "is_seller", "created_at",',
    '"state_data", "city_data", "status", "is_seller", "steps", "is_approve", "is_delete", "is_complete", "member_role", "role", "created_at",','history list fields');
  h=one(h,"import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';",
    "import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';\nimport {bulk221HistoryPredicate} from '@/lib/localBulk221HistoryFilter';",'native helper import');
  h=one(h,"{id:'u.user_id',created_at:'u.created_at'",
    "{id:'u.user_id',steps:'u.step',created_at:'u.created_at'",'step sort whitelist');
  h=one(h,'elcina_member:v.elcina_member,is_seller:v.is_seller,step:v.step,status:v.status,created_at:',
    "elcina_member:v.elcina_member,is_seller:v.is_seller,step:v.step,steps:v.step,status:v.status,is_approve:v.is_approve,is_delete:v.is_delete,is_complete:v.is_complete,member_role:v.member_role,role:Number(v.is_seller)===1?'Seller':'Buyer',created_at:",
    'native response field projection');
  // Insert after the actual serverFilters() where/params declaration rather than
  // relying on exact spacing of the later `const search` statement. The local
  // source can have additional comments or whitespace around search.
  const filterFn = /function\s+serverFilters\s*\(\s*sp\s*:\s*URLSearchParams\s*\)\s*\{/g;
  const fnMatches = [...h.matchAll(filterFn)];
  must(fnMatches.length===1,`expected exactly one serverFilters() definition; observed ${fnMatches.length}`);
  const sectionStart = fnMatches[0].index + fnMatches[0][0].length;
  const sectionEnd = h.indexOf('async function serverSide(',sectionStart);
  must(sectionEnd>sectionStart,'serverFilters() boundary changed; no edits');
  const section = h.slice(sectionStart,sectionEnd);
  const init = /\bconst\s+where\s*:\s*string\s*\[\]\s*=\s*\[\]\s*,\s*params\s*:\s*Arg\s*\[\]\s*=\s*\[\]\s*;/g;
  const initMatches = [...section.matchAll(init)];
  must(initMatches.length===1,`expected one serverFilters() bound SQL parameter initialization; observed ${initMatches.length}`);
  const updated = section.replace(init, matched => matched + "\n  const bucket=bulk221HistoryPredicate(sp.get('mail_type'));if(bucket===false)throw new Error('BAD_FILTER');if(bucket){where.push(bucket.sql);params.push(...bucket.params);}");
  h=h.slice(0,sectionStart)+updated+h.slice(sectionEnd);
}
const helper=readFileSync('scripts/bulk221-template-filter.ts','utf8');
const existingHelper=existsSync(F)?readFileSync(F,'utf8'):null;
if(isApplied){must(existingHelper===helper,'existing BULK221 helper differs');}
else{must(existingHelper===null || existingHelper===helper,'existing localBulk221HistoryFilter.ts differs; stop');}
const result={
  bulk:'BULK221', modified:isApplied?[]:[R,H], retained: [V,S,B], new_helper:F,
  confirmed_dropdown_values:keys,
  local_admin_page_candidates:pageCandidates,
  page_scan_scope:'src/', admin_page_direct_link_verified:adminPageVerified,
  shared_history_helper_verified:sharedUiHelperVerified,
  inspected_sql_evidence:['native Sellers grid','native Buyers grid','legacy Users model fields from previous review'],
  contract_note:'History Express signup/server-side never consumed mail_type or steps; this adds filter behavior following current Sellers/Buyers classification. Authenticated parity remains NOT VERIFIED.',
  no_database_writes:true, no_legacy_bridge_changes:true
};
// Final source transformations were computed and verified BEFORE writing files.
if(!isApplied){
  const eolR=original[R].includes('\r\n')?'\r\n':'\n';
  const eolH=original[H].includes('\r\n')?'\r\n':'\n';
  writeFileSync(R,r.replaceAll('\n',eolR),'utf8');
  writeFileSync(H,h.replaceAll('\n',eolH),'utf8');
  if(existingHelper===null)writeFileSync(F,helper,'utf8');
}
mkdirSync('migration/reports',{recursive:true});
writeFileSync('migration/reports/bulk221-history-filters.json',JSON.stringify(result,null,2)+'\n');
const md=['# BULK221 User History bucket filters and steps sorting','',
'Values from `src/lib/adminUserHistory.ts`:',...keys.map(k=>'- `'+k+'`'),'',
'## Full-src User History UI references',`Direct Admin TSX/JSX linkage verified: ${adminPageVerified?'YES':'NO — shared-helper contract verified; page linkage remains unverified'}`, '',...pageCandidates.map(p=>'- `'+p.path+'`: '+p.signals.join(', ')+'\n'+p.evidence.map(x=>'  - L'+x.line+': `'+x.text.replaceAll('`','')+'`').join('\n')),'',
'## Native SQL scope','BULK221 uses static allowlisted `users` flags, bound 0/1 SQL parameters, shared filtered count and paginated data query, and `steps` → `u.step` sort.',
'', '## Important parity limitation',result.contract_note,'',
'No React/DB/schema/bridge modifications. No authenticated credentials, writes, or Express-vs-Next live parity tests.'];
writeFileSync('migration/reports/bulk221-history-filters.md',md.join('\n')+'\n');
console.log(`BULK221: ${isApplied?'already applied':'native filter SQL and UI fields installed'}; src/ UI references: ${pageCandidates.length}; direct Admin page link: ${adminPageVerified}; dropdowns: ${keys.length}.`);
