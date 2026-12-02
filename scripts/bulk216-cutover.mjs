import {readFileSync,writeFileSync,existsSync,mkdirSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

// BULK216: four authenticated GET action adapters only. No DB/schema writes, no HTTP in installer.
const paths={enquiry:'src/app/admin/enquiry-data/route.ts',management:'src/app/admin/management-data/route.ts'};
const marker='BULK216: native composite GET';
const fail=(s)=>{throw Error('BULK216: '+s);};
function once(s,a,b,label){const n=s.split(a).length-1;if(n!==1)fail(`${label} anchor count ${n}; refusing change`);return s.replace(a,b);}
function injectBefore(s,anchor,block,label){return once(s,anchor,block+'\n'+anchor,label);}

const enquiryHelpers=`// BULK216: native composite GET. Parent route checks signed Admin cookie before calling these helpers.
async function bulk216EnquiryDetail(request: NextRequest, number: string): Promise<NextResponse | null> {
  try {
    const detailResponse = await bulk181Read(request, number, "detail");
    if (detailResponse.status === 404) return json({message: "Enquiry not found."}, 404);
    if (!detailResponse.ok) return null;
    const item = record(await detailResponse.json());
    const id = leadText(item.id);
    if (!item.enquiry_number || !numericId.test(id)) return null;
    let messages: LeadRecord[] = [];
    if (item.user_id != null) {
      const url = new URL(\`/v2/api/enquiries/messages?enq_id=\${id}\`, request.url);
      const nativeRequest = new NextRequest(url, {headers: {cookie: request.headers.get("cookie") ?? ""}});
      const response = await bulk180Read(nativeRequest, "messages");
      if (!response.ok) return null;
      const data = record(await response.json());
      if (!Array.isArray(data.data)) return null;
      messages = data.data.map((entry: unknown) => pick(record(entry),
        ["id", "user_id", "user_fname", "user_lname", "user_file", "seller_file", "message", "updated_at", "created_at"]));
    }
    let previous = "", next = "";
    const pending = item.is_approve != null && Number(item.is_approve) === 0 && Number(item.is_delete) !== 1;
    if (pending) {
      const [prevResponse, nextResponse] = await Promise.all([
        bulk181Read(request, number, "previous"), bulk181Read(request, number, "next"),
      ]);
      if (!prevResponse.ok || !nextResponse.ok) return null;
      previous = leadText(record(await prevResponse.json()).prev);
      next = leadText(record(await nextResponse.json()).next);
    }
    const product = record(item.product_details);
    return json({
      record: {
        ...pick(item, ["id", "user_id", "enquiry_number", "name", "email", "phone", "company", "from_full_name", "from_email",
          "from_mobile", "from_organization_name", "created_at", "quantity", "description", "is_approve", "is_delete",
          "seller_category_names", "seller_subcategory_names", "enquiry_product"]),
        product_details: {
          ...pick(product, ["title", "slug", "description"]),
          category: record(product.Categories).name,
          sub_category: record(product.SubCategories).name,
          company: record(product.company_info).organization_name,
        },
      }, messages, previous, next,
    } satisfies LeadDetailResult);
  } catch { return null; }
}
async function bulk216OpenDetail(request: NextRequest, id: string): Promise<NextResponse | null> {
  try {
    const detailResponse = await bulk178OpenEnquiry(request, "detail", id);
    if (detailResponse.status === 404) return json({message: "Enquiry not found."}, 404);
    if (!detailResponse.ok) return null;
    const item = record(await detailResponse.json());
    if (!item.id) return null;
    const nativeRequest = new NextRequest(new URL(\`/v2/api/open_enquiries/messages?enquiry_id=\${id}\`, request.url),
      {headers: {cookie: request.headers.get("cookie") ?? ""}});
    const messagesResponse = await bulk178OpenEnquiry(nativeRequest, "messages");
    if (!messagesResponse.ok) return null;
    const raw: unknown = await messagesResponse.json();
    if (!Array.isArray(raw)) return null;
    const messages = raw.map((msg: unknown) => pick(record(msg), ["id", "user_id", "fname", "lname", "message", "created_at"]));
    return json({record: pick(item,
      ["id", "user_id", "fname", "lname", "name", "email", "mobile", "phone", "title", "description", "status", "created_at"]),
      messages} satisfies OpenEnquiryDetailResult);
  } catch { return null; }
}`;

function enquiry(input){
 let s=input.replace(/\r\n?/g,'\n');
 if(s.includes(marker))return input;
 for(const term of ['export async function GET','readAdminSession(request.cookies.get(adminSessionCookie)?.value)','BULK214: verified native read','const bulk214Dashboard','if (action === "open-detail")','if (action === "detail")']){
   if(!s.includes(term))fail('enquiry baseline missing '+term);
 }
 s=once(s,'import { bulk179Enquiries } from "@/lib/localBulk179Enquiries";',
 `import { bulk179Enquiries } from "@/lib/localBulk179Enquiries";\nimport { bulk180Read } from "@/lib/localBulk180EnquiriesReads";\nimport { bulk181Read } from "@/lib/localBulk181EnquiriesReads";\nimport { bulk178OpenEnquiry } from "@/lib/localBulk178OpenEnquiries";`,'enquiry helper imports');
 s=injectBefore(s,'export async function GET(request: NextRequest)',enquiryHelpers,'enquiry composite helper');
 const guard=/if \(!base && !bulk214Dashboard(?: && !bulk215Buyer)?\) return json\(\{ message: "Enquiry API is not configured\." \}, 503\);/g;
 const found=[...s.matchAll(guard)];if(found.length!==1)fail('enquiry remote base guard differs; inspect manually');
 s=s.replace(guard, `// ${marker}; only the two detail actions are candidates.\n  const bulk216Composite = ["detail", "open-detail"].includes(request.nextUrl.searchParams.get("action") ?? "") &&\n    process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";\n  if (!base && !bulk214Dashboard${found[0][0].includes('!bulk215Buyer')?' && !bulk215Buyer':''} && !bulk216Composite) return json({ message: "Enquiry API is not configured." }, 503);`);
 const openAnchor='if (!numericId.test(id)) return json({ message: "Invalid open enquiry ID." }, 400);';
 s=once(s,openAnchor,openAnchor+`\n      if (bulk216Composite) {\n        const nativeResponse = await bulk216OpenDetail(request, id);\n        if (nativeResponse) return nativeResponse;\n        if (!base) return json({message: "Native open enquiry detail unavailable."}, 503);\n      }`,'open detail native');
 const detailAnchor='if (!safeNumber.test(number)) return json({ message: "Invalid enquiry number." }, 400);';
 s=once(s,detailAnchor,detailAnchor+`\n      if (bulk216Composite) {\n        const nativeResponse = await bulk216EnquiryDetail(request, number);\n        if (nativeResponse) return nativeResponse;\n        if (!base) return json({message: "Native enquiry detail unavailable."}, 503);\n      }`,'lead detail native');
 return input.includes('\r\n')?s.replace(/\n/g,'\r\n'):s;
}

function management(input){
 let s=input.replace(/\r\n?/g,'\n');
 if(s.includes(marker))return input;
 for(const term of ['export async function GET','readAdminSession(request.cookies.get(adminSessionCookie)?.value)','BULK214: verified native read','const bulk214Roles','if (action === "options" || action === "export")','const list = await (async () => {']){
  if(!s.includes(term))fail('management baseline missing '+term);
 }
 s=once(s,'import { getList, getGrid } from "@/lib/localBulk119PublicReads";',
 `import { getList, getGrid } from "@/lib/localBulk119PublicReads";\nimport { listSubAdmin, subAdminGrid } from "@/lib/localBulk150SubAdmin";\nimport { localAccountDatabase } from "@/lib/localAccountDatabase";\nimport type { RowDataPacket } from "mysql2/promise";`,'management helper imports');
 const guard='if (!base && !bulk214Roles) return json({ message: "The management API is not configured." }, 503);';
 s=once(s,guard,`// ${marker}; both operations require signed Admin session.\n  const bulk216RolesExport = kind === "roles" && action === "export" && process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";\n  const bulk216SubAdminGrid = kind === "sub_admin" && action === "list" && process.env.SOURCEINDIA_BULK216_LEGACY_READS !== "1";\n  if (!base && !bulk214Roles && !bulk216RolesExport && !bulk216SubAdminGrid) return json({ message: "The management API is not configured." }, 503);`,'management remote base guard');
 const block=`    if (bulk216RolesExport) {
      try {
        const pool = localAccountDatabase();
        if (!pool) throw new Error("Native database unavailable");
        // Static read-only SQL uses the same join as native roles/server-side, adding is_delete for export filtering.
        const [rows] = await pool.execute<RowDataPacket[]>(\`SELECT r.role_id AS id,r.name,r.ticket_category,tc.name AS category_name,
          r.status,r.is_delete,r.created_at,r.updated_at FROM roles r
          LEFT JOIN ticket_categories tc ON tc.ticket_category_id=r.ticket_category
          WHERE (r.is_delete=0 OR r.is_delete IS NULL) ORDER BY r.role_id ASC LIMIT 10001\`);
        if (rows.length > 10000) throw new Error("Native roles export limit exceeded");
        return json(rows.map((entry: RowDataPacket) => {
          const row = record(entry);
          return pick({...row,getStatus:Number(row.status)===1?"Active":"Inactive"},fields);
        }));
      } catch { if (!base) return json({message:"Native roles export unavailable."},503); }
    }
    if (bulk216SubAdminGrid) {
      try {
        const [gridResponse, listResponse] = await Promise.all([subAdminGrid(request), listSubAdmin(request)]);
        if (!gridResponse.ok || !listResponse.ok) throw new Error("Native Sub Admin reads unavailable");
        const grid = record(await gridResponse.json());
        const all: unknown = await listResponse.json();
        const totalRecords = Number(grid.totalRecords), filteredRecords = Number(grid.filteredRecords);
        if (!Array.isArray(grid.data) || !Array.isArray(all) ||
            ![totalRecords,filteredRecords].every(n => Number.isSafeInteger(n) && n >= 0))
          throw new Error("Invalid native Sub Admin response");
        const addresses = new Map(all.map((entry: unknown) => {
          const row = record(entry);
          return [String(row.id),row.address ?? ""] as const;
        }));
        return json({data: grid.data.map((entry: unknown) => {
          const row = record(entry);
          if (!addresses.has(String(row.id))) throw new Error("Missing Sub Admin address mapping");
          return pick({...row,address:addresses.get(String(row.id)),getStatus:Number(row.status)===1?"Active":"Inactive"},fields);
        }),totalRecords,filteredRecords});
      } catch { if (!base) return json({message:"Native Sub Admin list unavailable."},503); }
    }`;
 s=injectBefore(s,'    if (action === "options" || action === "export") {',block,'management native branch');
 return input.includes('\r\n')?s.replace(/\n/g,'\r\n'):s;
}
export function transform(which,input){return which==='enquiry'?enquiry(input):which==='management'?management(input):fail('unknown transform '+which);}
export function run(root=process.cwd(),{tests=true,reports=true}={}){
 const before=new Map(),after=new Map(),created=[];
 for(const [key,rel] of Object.entries(paths)){
  const full=join(root,rel);if(!existsSync(full))fail('missing route '+rel);
  const current=readFileSync(full,'utf8');before.set(full,current);after.set(full,transform(key,current));
 }
 for(const [rel,signature] of [
  ['src/lib/localBulk180EnquiriesReads.ts','export async function bulk180Read'],
  ['src/lib/localBulk181EnquiriesReads.ts','export async function bulk181Read'],
  ['src/lib/localBulk178OpenEnquiries.ts','export async function bulk178OpenEnquiry'],
  ['src/lib/localBulk150SubAdmin.ts','export async function subAdminGrid'],
  ['src/lib/localBulk119PublicReads.ts','export async function getGrid'],
  ['src/lib/localAccountDatabase.ts','localAccountDatabase'],
 ]){
  const full=join(root,rel);if(!existsSync(full)||!readFileSync(full,'utf8').includes(signature))fail('native dependency missing: '+rel);
 }
 const changes=[...after].filter(([p,s])=>before.get(p)!==s);
 const report={bulk:216,reviewed:4,native_staged:[
  'GET /admin/enquiry-data?action=detail',
  'GET /admin/enquiry-data?action=open-detail',
  'GET /admin/management-data?kind=roles&action=export',
  'GET /admin/management-data?kind=sub_admin&action=list'],
  rollback:'SOURCEINDIA_BULK216_LEGACY_READS=1',notes:'Static read-only mappings. Authenticated response parity NOT VERIFIED. Native failures retain legacy GET fallback when configured.',writes_executed:false};
 const md='# BULK216 Admin native composite GET cutover\n\n'+report.native_staged.map(s=>'- '+s).join('\n')+'\n\n'+report.notes+'\nRollback: `SOURCEINDIA_BULK216_LEGACY_READS=1`\n';
 const out=[['bulk216-admin-native-cutover.json',JSON.stringify(report,null,2)+'\n'],['bulk216-admin-native-cutover.md',md]];
 const reportFiles=out.map(([name,body])=>[join(root,'migration/reports',name),body]);
 if(reports)for(const [p,body] of reportFiles)if(existsSync(p)&&readFileSync(p,'utf8')!==body)fail('report collision '+p);
 try{
  for(const [p,s] of changes)writeFileSync(p,s,'utf8');
  if(tests){const res=spawnSync(process.execPath,['--test','scripts/bulk216-contract.test.mjs'],{cwd:root,encoding:'utf8'});
   process.stdout.write(res.stdout||'');process.stderr.write(res.stderr||'');if(res.status!==0)fail('contract tests failed; source reverted');}
  if(reports){mkdirSync(join(root,'migration/reports'),{recursive:true});for(const [p,body] of reportFiles)if(!existsSync(p)){writeFileSync(p,body,'utf8');created.push(p);}}
 }catch(e){for(const [p,s] of before){if(readFileSync(p,'utf8')!==s)writeFileSync(p,s,'utf8');}for(const p of created)if(existsSync(p))unlinkSync(p);throw e;}
 return {reviewed:4,native:4,files_changed:changes.length,authenticated_parity:'NOT_VERIFIED'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{console.log('BULK216:',JSON.stringify(run()));}catch(e){console.error(e);process.exitCode=1;}}
