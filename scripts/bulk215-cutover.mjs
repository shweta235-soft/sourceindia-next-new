import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// BULK215: two safe native GET adaptations, four deferred contracts. Never sends HTTP requests or writes to DB.
const routePaths = {
  enquiry: 'src/app/admin/enquiry-data/route.ts',
  menu: 'src/app/admin/menu-data/route.ts',
};
const reportNames = ['bulk215-admin-native-cutover.json','bulk215-admin-native-cutover.md'];
const markerBuyer = 'BULK215: native buyer enquiry grid';
const markerShortcut = 'BULK215: native shortcut menu';
function fail(message) { throw Error('BULK215: ' + message); }
function replaceOnce(input, before, after, label) {
  const count = input.split(before).length - 1;
  if (count !== 1) fail(`${label}: expected one exact anchor, got ${count}`);
  return input.replace(before, after);
}
function transform(kind, source) {
  let s = source.replace(/\r\n?/g, '\n');
  const marker = kind === 'enquiry' ? markerBuyer : markerShortcut;
  if (s.includes(marker)) return source; // Idempotent; contracts checked in tests.
  if (!s.includes('readAdminSession(request.cookies.get(adminSessionCookie)?.value)') ||
      !s.includes('export async function GET')) fail(`${kind}: signed Admin GET boundary is missing`);
  if (kind === 'enquiry') {
    if (!s.includes('BULK214: verified native read') || !s.includes('bulk214Dashboard') ||
        !s.includes('import { NextRequest, NextResponse } from "next/server";')) {
      fail('enquiry: BULK214 baseline or runtime NextRequest import missing');
    }
    if (s.includes('buyerEnquiryList')) fail('enquiry: existing buyer handler needs manual inspection');
    s = replaceOnce(s,
      'import { bulk179Enquiries } from "@/lib/localBulk179Enquiries";',
      'import { bulk179Enquiries } from "@/lib/localBulk179Enquiries";\nimport { buyerEnquiryList } from "@/lib/localBulk193BuyerEnquiries";',
      'enquiry native helper import');
    s = replaceOnce(s,
      '  if (!base && !bulk214Dashboard) return json({ message: "Enquiry API is not configured." }, 503);',
`  // ${marker}; signed Admin cookie checked above. Private server token never reaches browser.
  const bulk215Buyer = request.nextUrl.searchParams.get("action") === "list" &&
    request.nextUrl.searchParams.get("view") === "buyer" &&
    process.env.SOURCEINDIA_BULK215_LEGACY_READS !== "1" &&
    (process.env.SOURCEINDIA_ADMIN_READ_API_TOKEN ?? "").length >= 32 &&
    (process.env.SOURCEINDIA_ADMIN_READ_API_TOKEN ?? "").length <= 512;
  if (!base && !bulk214Dashboard && !bulk215Buyer) return json({ message: "Enquiry API is not configured." }, 503);`,
      'enquiry base guard');
    s = replaceOnce(s,
      '    const result = await (async () => {\n      if (dashboard && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1") {',
`    const result = await (async () => {
      if (buyer && bulk215Buyer) {
        try {
          // Only pass sanitized, bounded adapter query and the server-side private read token.
          const nativeUrl = new URL(\`/v2/api/buyerenquiry/admin?\${upstream}\`, request.url);
          const nativeReq = new NextRequest(nativeUrl, {
            headers: { authorization: \`Bearer \${process.env.SOURCEINDIA_ADMIN_READ_API_TOKEN}\` },
          });
          const nativeRes = await buyerEnquiryList(nativeReq, "admin");
          if (nativeRes.ok) {
            const nativeData = record(await nativeRes.json());
            const total = Number(nativeData.totalRecords);
            const filtered = Number(nativeData.filteredRecords);
            if (Array.isArray(nativeData.data) && Number.isSafeInteger(total) &&
                Number.isSafeInteger(filtered) && total >= 0 && filtered >= 0)
              return { ...nativeData, totalRecords: total, filteredRecords: filtered };
          }
        } catch { /* Keep legacy GET fallback on native unavailability. */ }
      }
      if (dashboard && process.env.SOURCEINDIA_BULK214_LEGACY_READS !== "1") {`,
      'enquiry buyer list');
  } else if (kind === 'menu') {
    if (!s.includes('BULK213_LEGACY_READS') || !s.includes('getMenus, getMenuCount') ||
        !s.includes('kind === "shortcut"')) fail('menu: BULK213 baseline missing');
    if (s.includes('listShortcuts')) fail('menu: native shortcut already in file; inspect before changing');
    s = replaceOnce(s,
      'import { getMenus, getMenuCount } from "@/lib/localBulk128FrontMenu";',
      'import { getMenus, getMenuCount } from "@/lib/localBulk128FrontMenu";\nimport { listShortcuts } from "@/lib/localBulk135Shortcuts";',
      'menu native helper import');
    s = replaceOnce(s,
      '  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");\n  if (!base && (request.nextUrl.searchParams.get("kind") !== "front" || process.env.SOURCEINDIA_BULK213_LEGACY_READS === "1"))',
`  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");
  // ${marker}; signed Admin cookie verified before calling read-only native helper.
  const bulk215Shortcut = request.nextUrl.searchParams.get("kind") === "shortcut" &&
    process.env.SOURCEINDIA_BULK215_LEGACY_READS !== "1";
  if (!base && !bulk215Shortcut && (request.nextUrl.searchParams.get("kind") !== "front" || process.env.SOURCEINDIA_BULK213_LEGACY_READS === "1"))`,
      'menu base guard');
    s = replaceOnce(s,
      '  async function read(path: string): Promise<unknown> {\n    if (process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1" && kind === "front") {',
`  async function read(path: string): Promise<unknown> {
    if (bulk215Shortcut && path === "shortcut/shortcut_menus") {
      try {
        const nativeRes = await listShortcuts(request);
        if (nativeRes.ok) {
          const value: unknown = await nativeRes.json();
          if (Array.isArray(value)) return value;
        }
      } catch { /* Preserve existing GET fallback. */ }
    }
    if (process.env.SOURCEINDIA_BULK213_LEGACY_READS !== "1" && kind === "front") {`,
      'menu shortcut GET');
  }
  return source.includes('\r\n') ? s.replace(/\n/g, '\r\n') : s;
}

export function run(root=process.cwd(), { test=true, reports=true }={}) {
  const original = new Map(), changed = [], created = [];
  // Preflight ALL source and native helper contracts before any write.
  for (const [which, p] of Object.entries(routePaths)) {
    const full = join(root,p);
    if (!existsSync(full)) fail('missing route ' + p);
    const source=readFileSync(full,'utf8');
    original.set(full,source);
    const updated=transform(which,source);
    if (source!==updated) changed.push([full,updated]);
  }
  for (const [p,exp] of [
    ['src/lib/localBulk193BuyerEnquiries.ts','export async function buyerEnquiryList'],
    ['src/lib/localBulk135Shortcuts.ts','export async function listShortcuts'],
  ]) {
    const f=join(root,p);
    if (!existsSync(f) || !readFileSync(f,'utf8').includes(exp)) fail('missing native GET helper '+p);
  }
  const report = {
    bulk:215, reviewed:6, native_staged:[
      'GET /admin/enquiry-data?action=list&view=buyer',
      'GET /admin/menu-data?kind=shortcut',
    ], legacy_retained:[
      'GET /admin/enquiry-data?action=detail',
      'GET /admin/enquiry-data?action=open-detail',
      'GET /admin/management-data?kind=roles&action=export',
      'GET /admin/management-data?kind=sub_admin&action=list',
    ], prerequisites:'BULK213 & BULK214 route adaptations',
    buyer_token:'SOURCEINDIA_ADMIN_READ_API_TOKEN (private server env; if absent, retain legacy fallback)',
    rollback:'SOURCEINDIA_BULK215_LEGACY_READS=1',
    authenticated_live_parity:'NOT_VERIFIED',
    writes_executed:false,
  };
  const output = [
    JSON.stringify(report,null,2)+'\n',
    '# BULK215 Admin native action cutover\n\nTwo staged native GET mappings:\n'+
    report.native_staged.map(x=>'- '+x).join('\n')+'\n\nFour legacy GET fallbacks retained:\n'+
    report.legacy_retained.map(x=>'- '+x).join('\n')+
    '\n\nRollback: `SOURCEINDIA_BULK215_LEGACY_READS=1`\n'+
    'Buyer native read requires server-side `SOURCEINDIA_ADMIN_READ_API_TOKEN`. '+
    'Authenticated response parity is NOT verified. No writes or external HTTP requests executed.\n',
  ];
  // Existing report collisions MUST be checked before applying source modifications.
  const reportTargets = reportNames.map((n,i)=>[join(root,'migration/reports',n),output[i]]);
  if (reports) for (const [path,body] of reportTargets) {
    if (existsSync(path) && readFileSync(path,'utf8') !== body) fail('report exists with different content: '+path);
  }
  try {
    for (const [path,body] of changed) writeFileSync(path,body,'utf8');
    if (test) {
      const result=spawnSync(process.execPath,['--test','scripts/bulk215-contract.test.mjs'],{cwd:root,encoding:'utf8'});
      process.stdout.write(result.stdout??'');process.stderr.write(result.stderr??'');
      if (result.status!==0) fail('contract tests failed; source reverted');
    }
    if (reports) {
      mkdirSync(join(root,'migration/reports'),{recursive:true});
      for (const [path,body] of reportTargets) if (!existsSync(path)) {
        writeFileSync(path,body,'utf8');created.push(path);
      }
    }
  } catch (e) {
    for (const [path,body] of original) {
      if (readFileSync(path,'utf8') !== body) writeFileSync(path,body,'utf8');
    }
    for (const path of created) if (existsSync(path)) unlinkSync(path);
    throw e;
  }
  return { reviewed:6,native:2,deferred:4,files_changed:changed.length };
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try { console.log('BULK215:',JSON.stringify(run())); }
  catch (e) {console.error(e);process.exitCode=1;}
}
