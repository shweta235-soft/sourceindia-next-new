import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
// BULK214: native read cutover for 4 verified action contracts; other 6 deferred.
const paths={enquiry:'src/app/admin/enquiry-data/route.ts',management:'src/app/admin/management-data/route.ts',member:'src/app/admin/member-data/route.ts',menu:'src/app/admin/menu-data/route.ts'};
const marker='BULK214: verified native read';
const fail=x=>{throw Error('BULK214 '+x);};
function replaceOnce(s,a,b,n){const k=s.split(a).length-1;if(k!==1)fail(`${n} anchor count ${k}`);return s.replace(a,b);}
function transform(which,input){
 let s=input.replace(/\r\n?/g,'\n');
 if(s.includes(marker))return input;
 if(!s.includes('export async function GET')||!s.includes('readAdminSession(request.cookies.get(adminSessionCookie)?.value)'))fail(`${which}: Admin GET guard missing`);
 if(which==='enquiry'){
  if(!s.includes('bulk179Enquiries')||!s.includes('BULK213: native counts'))fail('BULK213 enquiry prerequisite missing');
  s=replaceOnce(s,'import { type NextRequest, NextResponse } from "next/server";','import { NextRequest, NextResponse } from "next/server";','enquiry import');
  s=replaceOnce(s,'  if (!base) return json({ message: "Enquiry API is not configured." }, 503);',
`  // ${marker}; authenticated response parity pending.
  const bulk214Dashboard = request.nextUrl.searchParams.get("action") === "list" &&
    request.nextUrl.searchParams.get("view") === "dashboard" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1";
  if (!base && !bulk214Dashboard) return json({ message: "Enquiry API is not configured." }, 503);`,'enquiry remote guard');
  s=replaceOnce(s,'    const result = await fetchRecord(`${path}?${upstream}`);',
`    const result = await (async () => {
      if (dashboard && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1") {
        try {
          const url = new URL(\`/v2/api/enquiries/server-side?\${upstream}\`, request.url);
          const nativeRequest = new NextRequest(url, { headers: { cookie: request.headers.get("cookie") ?? "" } });
          const response = await bulk179Enquiries(nativeRequest, "grid");
          if (response.ok) {
            const value = record(await response.json());
            if (Array.isArray(value.data) && Number.isSafeInteger(value.totalRecords) &&
                Number.isSafeInteger(value.filteredRecords)) return value;
          }
        } catch { /* Fall back to existing GET adapter. */ }
      }
      if (!base) throw new UpstreamError(503);
      return fetchRecord(\`\${path}?\${upstream}\`);
    })();`,'enquiry dashboard result');
 }
 if(which==='management'){
  if(!s.includes('import { getList } from "@/lib/localBulk119PublicReads";'))fail('BULK213 management prerequisite missing');
  s=replaceOnce(s,'import { getList } from "@/lib/localBulk119PublicReads";','import { getList, getGrid } from "@/lib/localBulk119PublicReads";','roles import');
  s=replaceOnce(s,'  if (!base) return json({ message: "The management API is not configured." }, 503);',
`  // ${marker}; authenticated response parity pending.
  const bulk214Roles = kind === "roles" && action === "list" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1";
  if (!base && !bulk214Roles) return json({ message: "The management API is not configured." }, 503);`,'roles base guard');
  s=replaceOnce(s,'    const list = record(await read(`${kind}/server-side?${query}`));',
`    const list = await (async () => {
      if (bulk214Roles) {
        try {
          const nativeReq = new Request(new URL(\`/v2/api/roles/server-side?\${query}\`, request.url));
          const nativeRes = await getGrid(nativeReq, "roles");
          if (nativeRes.ok) {
            const data = record(await nativeRes.json());
            if (Array.isArray(data.data) && Number.isSafeInteger(data.totalRecords) && Number.isSafeInteger(data.filteredRecords)) {
              return { ...data, data: data.data.map((value: unknown) => {
                const row = record(value);
                return { ...row, getStatus: Number(row.status) === 1 ? "Active" : "Inactive" };
              }) };
            }
          }
        } catch { /* Fall back to existing GET adapter. */ }
      }
      if (!base) throw new Error("Remote roles API not configured.");
      return record(await read(\`\${kind}/server-side?\${query}\`));
    })();`,'roles native grid');
 }
 if(which==='member'){
  if(!s.includes('BULK212: signed-session native member read mapping')||!s.includes('bulk168Read')||!s.includes('bulk170SellerGet'))fail('BULK212 member prerequisite missing');
  s=replaceOnce(s,'  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");',
`  // ${marker}; authenticated response parity pending.
  if (action === "detail" && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1") {
    const id = input.get("id") ?? "";
    if (!ids.test(id)) return json({ message: "Invalid member ID." }, 400);
    try {
      const nativeReq = new NextRequest(new URL(\`/v2/api/\${kind}/\${id}\`, request.url),
        { headers: { cookie: request.headers.get("cookie") ?? "" } });
      const response = kind === "buyers" ? await bulk168Read(nativeReq, "detail", id)
        : await bulk170SellerGet(nativeReq, "detail", id);
      if (response.status === 404) return json({ message: "Member not found." }, 404);
      if (response.ok) {
        const row = object(await response.json());
        if (!row.id || (row.is_seller != null && Number(row.is_seller) !== Number(kind === "sellers"))) {
          return json({ message: "Member not found." }, 404);
        }
        return json({
          ...pick(row, [...commonFields, ...detailFields]), id,
          categories: Array.isArray(row.categories)
            ? row.categories.map((entry) => pick(entry, ["category_id", "category_name", "subcategory_id", "subcategory_name"])) : [],
        });
      }
      if ([400, 401, 403].includes(response.status)) return json({ message: "Native member read unavailable." }, response.status);
    } catch { /* Fall back to existing signed-session GET adapter on native unavailability. */ }
  }
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");`,'member detail');
 }
 if(which==='menu' && !s.includes('kind === "shortcut"'))fail('shortcut menu contract missing');
 return input.includes('\r\n') ? s.replace(/\n/g,'\r\n') : s;
}
export function run(base=process.cwd(),{tests=true,reports=true}={}){
 const before=new Map(),after=new Map();
 for(const [key,path] of Object.entries(paths)){
  const full=join(base,path);if(!existsSync(full))fail(`missing route: ${path}`);
  const src=readFileSync(full,'utf8');before.set(full,src);after.set(full,transform(key,src));
 }
 for(const p of ['src/lib/localBulk179Enquiries.ts','src/lib/localBulk168Buyers.ts','src/lib/localBulk170Sellers.ts','src/lib/localBulk119PublicReads.ts']){
  if(!existsSync(join(base,p)))fail('missing helper: '+p);
 }
 const changes=[...after].filter(([p,s])=>before.get(p)!==s), created=[];
 try{
  for(const [p,s] of changes)writeFileSync(p,s,'utf8');
  if(tests){
   const x=spawnSync(process.execPath,['--test','scripts/bulk214-contract.test.mjs'],{cwd:base,encoding:'utf8'});
   process.stdout.write(x.stdout||'');process.stderr.write(x.stderr||'');
   if(x.status!==0)fail('contract tests failed; changes reverted');
  }
  if(reports){
   const dir=join(base,'migration/reports');mkdirSync(dir,{recursive:true});
   const native=['GET /admin/enquiry-data?action=list&view=dashboard','GET /admin/management-data?kind=roles&action=list','GET /admin/member-data?kind=buyers&action=detail','GET /admin/member-data?kind=sellers&action=detail'];
   const deferred=['GET /admin/enquiry-data?action=detail','GET /admin/enquiry-data?action=open-detail','GET /admin/enquiry-data?action=list&view=buyer','GET /admin/management-data?kind=roles&action=export','GET /admin/management-data?kind=sub_admin&action=list','GET /admin/menu-data?kind=shortcut'];
   const report={bulk:214,candidates:10,native,deferred,files_changed:[paths.enquiry,paths.management,paths.member],rollback:'SOURCEINDIA_BULK214_LEGACY_READS=1',verification:'Static contracts only; authenticated response parity pending',writes_executed:false};
   const out=[['bulk214-admin-native-cutover.json',JSON.stringify(report,null,2)+'\n'],['bulk214-admin-native-cutover.md',`# BULK214 Admin native read cutover\n\n## 4 staged native GET mappings\n${native.map(x=>'- '+x).join('\n')}\n\n## 6 mappings preserved on legacy GET\n${deferred.map(x=>'- '+x).join('\n')}\n\nSet \`SOURCEINDIA_BULK214_LEGACY_READS=1\` to use the existing read adapters. Authenticated/live parity is NOT verified.\n`]];
   for(const [name,body] of out){const path=join(dir,name);if(existsSync(path)){if(readFileSync(path,'utf8')!==body)fail('report conflict '+name);}else{writeFileSync(path,body);created.push(path);}}
  }
 }catch(e){for(const [p,s] of before){if(readFileSync(p,'utf8')!==s)writeFileSync(p,s,'utf8');}for(const p of created)unlinkSync(p);throw e;}
 return {reviewed:10,native:4,deferred:6,changed:changes.length};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){try{console.log('BULK214',JSON.stringify(run()));}catch(e){console.error(e);process.exitCode=1;}}
