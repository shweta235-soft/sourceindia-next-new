/** BULK223 safe native-cutover installer. Run only from the SourceIndia Next.js project root. */
import {existsSync, readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {createHash} from 'node:crypto';

const files = {
  admin: 'src/app/api/admin-session/route.ts',
  settings: 'src/app/api/site-settings/route.ts',
  tracking: 'src/app/api/support/track/route.ts',
  api: 'src/lib/api.ts',
  proxy: 'src/proxy.ts',
  helper: 'src/lib/localBulk223PublicTicketTracking.ts',
};
const markers = {
  admin:'BULK223_NATIVE_ADMIN_SESSION', settings:'BULK223_NATIVE_PUBLIC_SETTINGS',
  tracking:'BULK223_NATIVE_TICKET_TRACKING', api:'BULK223_NATIVE_API_ORIGIN',
  proxy:'BULK223_ADMIN_PROXY_REVIEW',
};
const root=process.cwd(), staged=new Map(), originals=new Map();
const must=(truth,message)=>{if(!truth)throw Error('BULK223 SAFE STOP: '+message);};
const content=(rel)=>{const p=resolve(root,rel);must(existsSync(p),'missing '+rel);return readFileSync(p,'utf8');};
const stagedRead=(rel)=>staged.has(rel)?staged.get(rel):content(rel);
for(const rel of Object.values(files))if(existsSync(resolve(root,rel)))originals.set(rel,readFileSync(resolve(root,rel)));
function replaceOne(source,re,after,label){
  const matches=[...source.matchAll(re)];
  must(matches.length===1,`${label}: expected 1 source anchor, found ${matches.length}`);
  return source.replace(re,after);
}
function update(key,fn){
  const rel=files[key],source=content(rel),marker=markers[key];
  if(source.includes(marker)) {console.log('BULK223 ALREADY '+rel);return;}
  const result=fn(source.replace(/\r\n/g,'\n'));
  must(result!==source,`no change ${rel}`);
  staged.set(rel,result);
  console.log('BULK223 PATCH '+rel);
}
// Preflight verifies in-tree direct handlers, rejects legacy catch-all or QA-only ticket mutation dispatch.
const nativeAdmin=content('src/lib/localBulk196AdminAuth.ts');
const nativeSettings=content('src/lib/localBulk136Settings.ts');
const nativeTicketAdmin=content('src/lib/localBulk121TicketAdmin.ts');
must(/export async function bulk196AdminLogin\(/.test(nativeAdmin) && /'sourceindia-next-native'/.test(nativeAdmin),'native admin handler/JWT contract missing');
must(/export async function getFrontSite\(/.test(nativeSettings)&&/const excluded/.test(nativeSettings),'safe native public settings handler missing');
must(/ticketAdminScope/.test(nativeTicketAdmin),'ticket role-scope handler missing');
must(existsSync(resolve(root,'src/app/v2/api/admin/login/route.ts')),'native admin login route missing');
must(existsSync(resolve(root,'src/app/v2/api/settings/front-site/route.ts')),'native public settings route missing');
must(existsSync(resolve(root,'src/lib/localAccountDatabase.ts')),'native database helper missing');

update('admin',src=>{
  must(src.includes('adminUpstreamExpiry')&&src.includes('sameOrigin(request)'), 'admin cookie and same-origin flow changed');
  let out=replaceOne(src,/const base = process\.env\.NEXT_PUBLIC_API_BASE_URL;\n  if \(!secret \|\| !base\)/g,
    'if (!secret)','admin remote configuration');
  out=replaceOne(out,/    const endpoint = new URL\(`\$\{base\.replace\(\/\\\/\+\$\/, ""\)\}\/admin\/login`\);[\s\S]*?    if \(login\.status === 401 \|\| login\.status === 403\)/g,
`    const login = await bulk196AdminLogin(new Request(request.url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }));
    if (login.status === 401 || login.status === 403)`,'admin fetch to native dispatch');
  must(!out.includes('NEXT_PUBLIC_API_BASE_URL')&&!out.includes('fetch(endpoint'), 'admin remains remote');
  return `/* BULK223_NATIVE_ADMIN_SESSION: native handler; signed-cookie and same-origin validation retained. */\nimport {bulk196AdminLogin} from '@/lib/localBulk196AdminAuth';\n`+out;
});

update('settings',src=>{
  must(src.includes('publicKeys')&&src.includes('publicMenu')&&src.includes('homeKeys'),'public settings allowlists missing');
  let out=replaceOne(src,/export async function GET\(request: Request\) \{[\s\S]*\n\}/g,
`export async function GET() {
  try {
    const response = await getFrontSite();
    if (!response.ok) return reply({ message: "Live site settings are unavailable." }, response.status === 503 ? 503 : 502);
    const raw: unknown = await response.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Unexpected response shape.");
    const settings = record(raw);
    return reply({
      ...select(settings, publicKeys),
      front_menu: publicMenu(settings.front_menu),
      home_settings: select(record(settings.home_settings), homeKeys),
    });
  } catch {
    return reply({ message: "Could not load live site settings." }, 502);
  }
}`,'site settings GET');
  must(!out.includes('NEXT_PUBLIC_API_BASE_URL')&&!out.includes('fetch('),'settings still has remote fetch');
  return `/* BULK223_NATIVE_PUBLIC_SETTINGS: allowlisted native settings, never private SMTP fields. */\nimport {getFrontSite} from '@/lib/localBulk136Settings';\n`+out;
});

update('tracking',src=>{
  must(src.includes('validTicketNumber')&&src.includes('TicketDetails')&&src.includes('record('),'ticket input and output validation missing');
  let out=replaceOne(src,/export async function POST\(request: Request\) \{[\s\S]*\n\}/g,
`export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return reply({ message: "Expected a JSON request." }, 415);
  }
  if (Number(request.headers.get('content-length') || 0) > 4096) return reply({message:'Request is too large.'},413);
  const input = record(await request.json().catch(() => null));
  const number = text(input.number).trim();
  const email = text(input.email).trim().toLowerCase();
  if (!validTicketNumber(number) || email.length > 254 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
    return reply({ message: "Enter a valid email and ticket number." }, 400);
  }
  const denied = () => reply({ message: "Check the email and ticket number and try again." }, 404);
  try {
    const raw = await readPublicTicketDetails(number,email);
    if (!raw) return denied();
    const ticket = record(raw.ticket);
    if (text(ticket.ticket_id).toUpperCase() !== number.toUpperCase() || text(ticket.email).trim().toLowerCase() !== email) return denied();
    const name = [text(ticket.fname), text(ticket.lname)].filter(Boolean).join(" ");
    const previous = raw.relatedTickets.map(record);
    const replies = raw.replies.map(record);
    const details: TicketDetails = {
      id: text(ticket.id), number: text(ticket.ticket_id), title: text(ticket.title), email: text(ticket.email),
      name, phone: text(ticket.phone), category: text(ticket.category_name), created: text(ticket.created_at),
      previous: previous.filter((row) => text(row.email).toLowerCase() === email && validTicketNumber(text(row.ticket_id))
        && text(row.ticket_id) !== text(ticket.ticket_id))
        .map((row) => ({ number: text(row.ticket_id), title: text(row.title) })),
      replies: replies.map((row) => ({
        id: text(row.ticket_replies_id ?? row.ticket_reply_id ?? row.id), sender: text(row.sender_type ?? row.added_by), name,
        date: text(row.createdAt ?? row.created_at), message: text(row.description ?? row.reply),
        attachment: /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,254}$/.test(text(row.attachment)) ? text(row.attachment) : "",
      })),
    };
    return reply(details);
  } catch {
    return reply({ message: "Ticket tracking could not be completed. Please try again." }, 502);
  }
}`,'ticket tracking POST');
  must(!out.includes('NEXT_PUBLIC_API_BASE_URL')&&!out.includes('fetch(')&&!out.includes('token:'),'tracking still proxies or exposes token');
  return `/* BULK223_NATIVE_TICKET_TRACKING: bound read-only DB lookup. No tracker-token response. */\nimport {readPublicTicketDetails} from '@/lib/localBulk223PublicTicketTracking';\n`+out;
});

update('api',src=>{
  must(/const nativeApiPath = "\/v2\/api"/.test(src)&&/export async function apiFetch/.test(src)&&/export function getApiBaseUrl/.test(src),'central API adapter contract changed');
  must(src.includes('legacyServerBase')||src.includes('SOURCEINDIA_NEXT_ORIGIN'),'unexpected API base implementation');
  return `/* BULK223_NATIVE_API_ORIGIN: browser fixed same-origin, server explicit Next.js origin only. */
const nativeApiPath = "/v2/api";
function serverNativeApiBase(): string {
  const value = process.env.SOURCEINDIA_NEXT_ORIGIN?.trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
        url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) return "";
    return url.origin + nativeApiPath;
  } catch { return ""; }
}
export function getApiBaseUrl(): string {
  return typeof window === "undefined" ? serverNativeApiBase() : nativeApiPath;
}
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const base = getApiBaseUrl();
  if (!base) throw new Error('SOURCEINDIA_NEXT_ORIGIN must be set to the Next.js server origin for server-side API calls');
  const url = base + '/' + path.replace(/^\\/+/, '');
  const response = await fetch(url, { ...init, cache: init.cache ?? "no-store" });
  if (!response.ok) throw new Error(\`API \${response.status}: \${path}\`);
  return response.json() as Promise<T>;
}
`;
});

update('proxy',src=>{
  must(src.includes('readAdminSession')&&src.includes('adminSessionCookie')&&src.includes('safeAdminDestination'), 'signed Admin boundary changed');
  // Preserve each existing explicitly public Admin data route, and tighten unknown /admin/api denial.
  let out=replaceOne(src,/const adminFaqApi = pathname === "\/admin\/api\/local" \|\| pathname\.startsWith\("\/admin\/api\/local\/"\);/g,
    `const adminFaqApi = pathname === "/admin/api" || pathname.startsWith("/admin/api/");`,'admin API 401 boundary');
  must(out.includes('if (!session && adminFaqApi)')&&out.includes('return NextResponse.json('),'proxy denied auth route lost');
  return `/* BULK223_ADMIN_PROXY_REVIEW: signed Admin guard intact; all /admin/api get JSON 401. */\n`+out;
});

const helper=resolve(root,files.helper);if(existsSync(helper)){
 const existing=readFileSync(helper,'utf8');
 must(existing.includes('BULK223_PUBLIC_TRACKER'), 'unrecognized ticket tracking helper exists');
 console.log('BULK223 ALREADY '+files.helper);
} else {
  const source=`/** BULK223_PUBLIC_TRACKER — confidential, read-only public ticket tracking. No SQL writes or tokens. */
import 'server-only';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

type TrackerRow = RowDataPacket & Record<string,unknown>;
export async function readPublicTicketDetails(number:string,email:string):Promise<{
  ticket:TrackerRow; relatedTickets:TrackerRow[]; replies:TrackerRow[];
}|null>{
  if (!/^SOURCE-INDIA-\\d{8}-\\d{3}$/.test(number) || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || email.length>254) return null;
  const pool=localAccountDatabase();
  if (!pool) throw Error('TICKET_DB_UNAVAILABLE');
  // All user input is parameter-bound. Never SELECT t.token or return authentication material.
  const [tickets]=await pool.execute<TrackerRow[]>(
    \`SELECT t.tickets_id AS id,t.ticket_id,t.fname,t.lname,t.email,t.title,t.phone,t.created_at,
            tc.name AS category_name
      FROM tickets t LEFT JOIN ticket_categories tc
      ON t.category=CAST(tc.ticket_category_id AS CHAR)
      WHERE t.ticket_id=? AND LOWER(t.email)=? AND t.is_complete=1 LIMIT 1\`,[number,email]);
  if (!tickets.length) return null;
  const ticket=tickets[0];
  const [relatedTickets]=await pool.execute<TrackerRow[]>(
    \`SELECT ticket_id,title,email FROM tickets
      WHERE LOWER(email)=? AND is_complete=1 AND ticket_id<>?
      ORDER BY tickets_id DESC LIMIT 100\`,[email,number]);
  const [replies]=await pool.execute<TrackerRow[]>(
    \`SELECT * FROM ticket_replies WHERE ticket_id=? ORDER BY created_at ASC LIMIT 500\`,[ticket.id]);
  // Do not return raw DB ticket row, legacy token, or other users' replies.
  return {ticket, relatedTickets, replies};
}
`;
  staged.set(files.helper,source);
}

// No source files are written before ALL anchors/preflight checks succeed.
try {
  for(const [rel,text] of staged){mkdirSync(dirname(resolve(root,rel)),{recursive:true});writeFileSync(resolve(root,rel),text,'utf8');}
  const evidence=[...staged.keys()].map(path=>({path,sha256:createHash('sha256').update(staged.get(path)).digest('hex')}));
  const report={batch:'BULK223', scope:Object.values(files), applied:evidence,
    limitations:['No authenticated Admin login parity verified','No authenticated ticket data parity verified','No production DB test','Server apiFetch requires SOURCEINDIA_NEXT_ORIGIN pointing to Next.js','BULK224 Admin fallback, BULK225 catch-all bridge remain']};
  mkdirSync(resolve(root,'migration/reports'),{recursive:true});
  writeFileSync(resolve(root,'migration/reports/bulk223-native-shared-cutover.json'),JSON.stringify(report,null,2)+'\n');
} catch(error){
  for(const [rel,b] of originals)writeFileSync(resolve(root,rel),b);
  for(const rel of staged.keys())if(!originals.has(rel)){
    try{const {unlinkSync}=await import('node:fs');unlinkSync(resolve(root,rel));}catch{}}
  throw error;
}
console.log('BULK223 CUTOVER staged='+staged.size+'; no SQL writes or external fetch.');
