import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root=process.cwd();
const routes=['enquiry-data','mail-history-data','management-data','member-data','menu-data','report-data'];
const file=(name)=>path.join(root,'src','app','admin',name,'route.ts');
const marker='// BULK212: signed-session native member read mapping; safe remote fallback on native 503.';
const importAnchor='import { type NextRequest, NextResponse } from "next/server";';
const actionAnchor='  const action = input.get("action") ?? "list";';
const legacyBase='  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");\n  if (!base) return json({ message: "Member API is not configured." }, 503);\n';
const nativeBlock=`  ${marker}\n  if ((action === "messages" && kind === "sellers") || (action === "sourcing" && kind === "buyers")) {\n    const nativeId = input.get("id") ?? "";\n    if (action === "sourcing" && !ids.test(nativeId)) return json({ message: "Invalid member ID." }, 400);\n    const nativeUrl = new URL(action === "messages" ? "/v2/api/sellers/with-messages" : "/v2/api/buyers/get-buyer-sourcing-interests", request.url);\n    if (action === "sourcing") nativeUrl.searchParams.set("user_id", nativeId);\n    try {\n      // Internal native functions, not a loopback HTTP request. Forward ONLY the signed session cookie.\n      const nativeReq = new NextRequest(nativeUrl, { headers: { cookie: request.headers.get("cookie") ?? "" } });\n      const nativeResponse = action === "messages"\n        ? await bulk170SellerGet(nativeReq, "with-messages")\n        : await bulk168Read(nativeReq, "get-buyer-sourcing-interests");\n      if (nativeResponse.ok) {\n        const data = object(await nativeResponse.json());\n        if (action === "messages" && Array.isArray(data.user_ids)) {\n          return json(data.user_ids.map(leadText).filter((value) => ids.test(value)));\n        }\n        if (action === "sourcing" && Array.isArray(data.data)) {\n          return json(data.data.map((item) => {\n            const row = object(item);\n            return { category_name: leadText(row.category_name),\n              subcategories: Array.isArray(row.subcategories)\n                ? row.subcategories.map((sub) => leadText(object(sub).name)).filter(Boolean) : [] };\n          }));\n        }\n        // Malformed native read response: preserve the existing read-only compatibility path.\n      } else if (nativeResponse.status !== 503) {\n        return json({ message: "Native member read unavailable." }, nativeResponse.status);\n      }\n    } catch {\n      // No writes; retain existing GET adapter behavior when native read is unavailable.\n    }\n  }\n`;

function exactlyOnce(source,needle,label){
 const n=source.split(needle).length-1;
 if(n!==1)throw new Error(`BULK212 unexpected ${label} count=${n}; no files modified.`);
}
function change(original){
 if(original.includes(marker)){
  if(!original.includes('await bulk170SellerGet(')||!original.includes('await bulk168Read('))throw new Error('BULK212 partially modified member route.');
  return original;
 }
 exactlyOnce(original,importAnchor,'NextRequest import');
 exactlyOnce(original,actionAnchor,'member action anchor');
 exactlyOnce(original,legacyBase,'member legacy base');
 if(!original.includes('readAdminSession(request.cookies.get(adminSessionCookie)?.value)')||!original.includes('const kind = input.get("kind")'))throw new Error('Member authorization / kind contract changed.');
 let s=original.replace(importAnchor,'import { NextRequest, NextResponse } from "next/server";\nimport { bulk168Read } from "@/lib/localBulk168Buyers";\nimport { bulk170SellerGet } from "@/lib/localBulk170Sellers";');
 s=s.replace(legacyBase,'');
 s=s.replace(actionAnchor,`${actionAnchor}\n${nativeBlock}${legacyBase.trimEnd()}`);
 if(s.includes('const base = process.env.NEXT_PUBLIC_API_BASE_URL') && s.indexOf('const base = process.env.NEXT_PUBLIC_API_BASE_URL') > s.indexOf('const signal = AbortSignal.timeout'))throw new Error('BULK212 legacy base moved after use.');
 return s;
}

for(const name of routes){
 const p=file(name);
 if(!fs.existsSync(p))throw new Error(`Missing route ${name}. No changes.`);
 const code=fs.readFileSync(p,'utf8');
 if(!code.includes('readAdminSession(request.cookies.get(adminSessionCookie)?.value)')||!code.includes('export async function GET'))throw new Error(`Authorization/GET contract changed: ${name}. No changes.`);
}
for (const [p,exportName] of [
  ['src/lib/localBulk168Buyers.ts','export async function bulk168Read'],
  ['src/lib/localBulk170Sellers.ts','export async function bulk170SellerGet'],
]) { const full=path.join(root,p); if(!fs.existsSync(full)||!fs.readFileSync(full,'utf8').includes(exportName)) throw new Error('Missing native read export: '+p+' (no changes).'); }
const member=file('member-data');
const old=fs.readFileSync(member,'utf8');
const updated=change(old);
const changed=old!==updated;
try {
 if(changed)fs.writeFileSync(member,updated,'utf8');
 const test=spawnSync(process.execPath,['--test','scripts/bulk212-contract.test.mjs'],{cwd:root,stdio:'inherit'});
 if(test.status!==0)throw new Error('BULK212 contract tests failed; original member route restored.');
 const details={bulk:212,status:'STAGED_NATIVE_READS',changed_files:changed?['src/app/admin/member-data/route.ts']:[],routes:routes.map(name=>({route:`/admin/${name}`,signed_admin_session:true,change:name==='member-data'?'native read for messages/sourcing with read-only fallback':'retained existing adapter pending authenticated per-action parity'})),native_actions:[{route:'/admin/member-data?kind=sellers&action=messages',function:'bulk170SellerGet',read:'with-messages'},{route:'/admin/member-data?kind=buyers&action=sourcing&id=<id>',function:'bulk168Read',read:'get-buyer-sourcing-interests'}],pending:['enquiry-data','mail-history-data','management-data','menu-data','report-data','member-data list/detail'],safety:{writes:false,legacy_bridge_changed:false,assets_changed:false,db_changed:false,react_changed:false},limitations:'No authenticated live response parity performed; native 503 preserves existing compatibility read.'};
 const folder=path.join(root,'migration','reports'); fs.mkdirSync(folder,{recursive:true});
 fs.writeFileSync(path.join(folder,'bulk212-admin-native-cutover.json'),JSON.stringify(details,null,2)+'\n');
 const md=['# BULK212 Admin Native Cutover','',`Member route: ${changed?'patched':'already patched'}`,'','## Native GET mappings','- Sellers messages -> bulk170SellerGet(with-messages)','- Buyer sourcing interests -> bulk168Read(get-buyer-sourcing-interests)','','## Preserved legacy adapters',...details.pending.map(x=>`- ${x}`),'','Auth and QA write guards unchanged. No authenticated/live parity claim.'];
 fs.writeFileSync(path.join(folder,'bulk212-admin-native-cutover.md'),md.join('\n')+'\n');
 console.log('BULK212: 6 route contracts inspected; 2 Member native GET action mappings staged; writes=0.');
 console.log('BULK212: authenticated parity of remaining 5 adapters PENDING; fallback kept.');
} catch(e){ if(changed)fs.writeFileSync(member,old,'utf8'); console.error(e.message); process.exitCode=1; }
