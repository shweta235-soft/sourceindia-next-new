import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// BULK213: narrowly scoped, fail-closed, in-memory rollback; no DB or HTTP writes.
const paths = [
  'src/app/admin/enquiry-data/route.ts',
  'src/app/admin/mail-history-data/route.ts',
  'src/app/admin/management-data/route.ts',
  'src/app/admin/member-data/route.ts',
  'src/app/admin/menu-data/route.ts',
  'src/app/admin/report-data/route.ts',
];
const root = process.cwd();
const fail=(message)=>{throw new Error(`BULK213 ${message}`);};
function one(src, before, after, label){
  if (src.includes(after)) return src;
  const first=src.indexOf(before);
  if(first<0 || first!==src.lastIndexOf(before))fail(`unexpected source anchor ${label}; refusing changes`);
  return src.replace(before,after);
}
function patch(path,source){
  let s=source;
  if(path.includes('/enquiry-data/')){
    s=one(s,'import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";',
`import { adminSessionCookie, readAdminSession } from "@/lib/adminSession";
import { bulk179Enquiries } from "@/lib/localBulk179Enquiries";`,'enquiry import');
    s=one(s,'  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");',
`  // BULK213: native counts require no remote API origin. Admin cookie was checked above.
  if (request.nextUrl.searchParams.get("action") === "counts" && process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1") {
    try {
      const response = await bulk179Enquiries(request, "count");
      if (!response.ok) return json({ message: "Native enquiry counts unavailable." }, 503);
      return json(pick(record(await response.json()), ["getApprove", "status1", "status2", "status0"]));
    } catch { return json({ message: "Native enquiry counts unavailable." }, 503); }
  }
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");`,'enquiry counts');
  }
  if(path.includes('/mail-history-data/')){
    s=one(s,'import { type NextRequest, NextResponse } from "next/server";',
`import { NextRequest, NextResponse } from "next/server";`,'mail NextRequest value');
    s=one(s,'import { mailCounters, mailDeliveryStatuses, validMailCode } from "@/lib/adminMailHistory";',
`import { mailCounters, mailDeliveryStatuses, validMailCode } from "@/lib/adminMailHistory";
import { sellerMailGrid, sellerMailDetails } from "@/lib/localBulk149SellerMailHistories";`,'mail native import');
    s=one(s,'  if (!base) return json({ message: "The mail history API is not configured." }, 503);',
`  if (!base && process.env.SOURCEINDIA_BULK213_LEGACY_READS === "1") return json({ message: "The mail history API is not configured." }, 503);`,'mail base guard');
    s=one(s,`    const response = await fetch(\`\${base}/seller_mail_histories/\${path}?\${query}\`, {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
    });`,
`    // Call the native read function directly; never HTTP-fetch our own Next.js app.
    const nativeRequest = new NextRequest(new URL(\`/v2/api/seller_mail_histories/\${path}?\${query}\`, request.url), { headers: request.headers });
    const response = process.env.SOURCEINDIA_BULK213_LEGACY_READS === "1"
      ? await fetch(\`\${base}/seller_mail_histories/\${path}?\${query}\`, {
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
      })
      : detail ? await sellerMailDetails(nativeRequest, code) : await sellerMailGrid(nativeRequest);`,'mail native dispatch');
  }
  if(path.includes('/management-data/')){
    s=one(s,'import { managementLists, type ManagementList } from "@/lib/adminManagement";',
`import { managementLists, type ManagementList } from "@/lib/adminManagement";
import { getList } from "@/lib/localBulk119PublicReads";`,'management import');
    s=one(s,'  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");',
`  // BULK213: Sub Admin role dropdown is sourced from the native roles read.
  if (kind === "sub_admin" && action === "options" && process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1") {
    try {
      const response = await getList("roles");
      if (!response.ok) return json({ message: "Native role options unavailable." }, 503);
      const data: unknown = await response.json();
      if (!Array.isArray(data)) return json({ message: "Invalid native role options." }, 502);
      return json(data.map((row) => record(row)).filter((row) => Number(row.is_delete ?? 0) === 0)
        .map((row) => pick(row, ["id", "name"])).filter(({ id, name }) => id && name));
    } catch { return json({ message: "Native role options unavailable." }, 503); }
  }
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");`,'management native options');
  }
  if(path.includes('/menu-data/')){
    s=one(s,'import type { MenuItem, MenuList } from "@/lib/adminMenuSettings";',
`import type { MenuItem, MenuList } from "@/lib/adminMenuSettings";
import { getMenus, getMenuCount } from "@/lib/localBulk128FrontMenu";`,'menu import');
    s=one(s,'  if (!base) return json({ message: "The menu settings API is not configured." }, 503);',
`  if (!base && (request.nextUrl.searchParams.get("kind") !== "front" || process.env.SOURCEINDIA_BULK213_LEGACY_READS === "1")) return json({ message: "The menu settings API is not configured." }, 503);`,'menu base guard');
    s=one(s,`  async function read(path: string): Promise<unknown> {
    const response = await fetch(\`\${base}/\${path}\`, {`,
`  async function read(path: string): Promise<unknown> {
    if (process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1" && kind === "front") {
      if (path === "front_menu/count") {
        const res = await getMenuCount(); if (!res.ok) throw new Error("Native menu counts unavailable.");
        return res.json();
      }
      if (path === "front_menu" || path.startsWith("front_menu?parent_id=")) {
        const res = await getMenus(); if (!res.ok) throw new Error("Native front menu unavailable.");
        const hierarchy: unknown = await res.json();
        if (!Array.isArray(hierarchy)) throw new Error("Invalid native menu response.");
        const flat: unknown[] = [];
        const walk = (item: unknown, depth: number) => {
          if (depth > 20) throw new Error("Invalid menu depth.");
          const row = record(item); if (!row.id) return;
          flat.push(row);
          if (Array.isArray(row.sub_menu)) row.sub_menu.forEach((child) => walk(child, depth + 1));
        };
        hierarchy.forEach((item) => walk(item, 0));
        return flat;
      }
    }
    if (!base) throw new Error("The menu settings API is not configured.");
    const response = await fetch(\`\${base}/\${path}\`, {`,'menu native hierarchy+counts');
  }
  if(path.includes('/report-data/')){
    s=one(s,'import { reportSources, reports, type ReportKind, type ReportSource } from "@/lib/adminReports";',
`import { reportSources, reports, type ReportKind, type ReportSource } from "@/lib/adminReports";
import { bulk115StatesForCountry, bulk115ByState } from "@/lib/localBulk115Location";`,'report import');
    s=one(s,`  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");
  if (!base) return json({ message: "The reports API is not configured." }, 503);
  const params = request.nextUrl.searchParams;`,
`  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");
  const params = request.nextUrl.searchParams;
  const nativeLocation = params.get("action") === "options" && ["states", "cities"].includes(params.get("source") ?? "") && process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1";
  if (!base && !nativeLocation) return json({ message: "The reports API is not configured." }, 503);`,'report native base guard');
    s=one(s,`      const result = await read(dependent ? \`\${source.path}/\${parent}\` : source.path);`,
`      const result = nativeLocation
        ? await (async () => {
          const response = key === "states" ? await bulk115StatesForCountry(new Request(new URL("/v2/api/location/states/101", request.url)), "101") : await bulk115ByState(parent);
          if (!response.ok) throw new Error("Native location options unavailable.");
          return response.json();
        })()
        : await read(dependent ? \`\${source.path}/\${parent}\` : source.path);`,'report native states/cities');
  }
  // Member Data's native messages/sourcing paths from BULK212 are intentionally not modified.
  return s;
}

export function runCutover(base=root,{test=true,report=true}={}){
  const original=new Map(), changed=new Map();
  for(const p of paths){const f=join(base,p);if(!existsSync(f))fail(`missing required: ${p}`);const current=readFileSync(f,'utf8');const normalized=current.replace(/\r\n/g,'\n').replace(/\r/g,'\n');const candidate=patch(p,normalized);original.set(f,current);changed.set(f,current.includes('\r\n') ? candidate.replace(/\n/g,'\r\n') : candidate);}
  const updates=[...changed].filter(([file,text])=>text!==original.get(file));
  try {
    for(const [f,content] of updates)writeFileSync(f,content,'utf8');
    if(test){const r=spawnSync(process.execPath,['--test','scripts/bulk213-contract.test.mjs'],{cwd:base,encoding:'utf8'});process.stdout.write(r.stdout||'');process.stderr.write(r.stderr||'');if(r.status!==0)fail(`contract test failure (${r.status})`);}
    if(report){const reportBody={bulk:213,reviewed:paths,changed:updates.map(([f])=>f.slice(base.length+1).replace(/\\/g,'/')),
      native:['enquiry-data?action=counts','mail-history-data?action=list|detail','management-data?kind=sub_admin&action=options','menu-data?kind=front','report-data?action=options&source=states|cities'],
      preserved:['member-data BULK212 native messages/sourcing','other legacy actions','asset.ts','localLegacyExpressBridge.ts','localBulk121TicketWriteBridge.ts'],
      limitations:['authenticated response parity not proven','legacy fallback switch: SOURCEINDIA_BULK213_LEGACY_READS=1','no writes tested']};
      const dest=join(base,'migration/reports');mkdirSync(dest,{recursive:true});writeFileSync(join(dest,'bulk213-frontend-native-cutover.json'),JSON.stringify(reportBody,null,2)+'\n');
      writeFileSync(join(dest,'bulk213-frontend-native-cutover.md'),`# BULK213 Admin native read cutover\n\nChanged adapters: ${reportBody.changed.join(', ')}\n\nNative actions: ${reportBody.native.join('; ')}\n\nOther actions retain existing remote behavior. Authenticated parity is NOT verified.\n`);
    }
  }catch(error){for(const [f,content] of original)if(readFileSync(f,'utf8')!==content)writeFileSync(f,content,'utf8');throw error;}
  return {changed:updates.length,reviewed:paths.length};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const out=runCutover();console.log(`BULK213 installed: ${out.changed} adapter(s) changed, ${out.reviewed} reviewed. Next: npm run build.`);}catch(e){console.error(e);process.exitCode=1;}
}
