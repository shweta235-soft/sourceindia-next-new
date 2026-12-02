import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const prefix = 'src/app/admin/';
const paths = Object.fromEntries(['site-settings-data', 'submission-data', 'support-data', 'user-activity-data', 'user-history-data'].map(name => [name, `${prefix}${name}/route.ts`]));
const modified = ['site-settings-data','submission-data','user-activity-data','user-history-data'];
const read = p => readFileSync(join(root,p),'utf8');
const assert = (condition, message) => {if(!condition) throw Error(`BULK211: ${message}`);};
const count=(s,needle)=>s.split(needle).length-1;
const addImport=(s,anchor,statement)=>{
  if(s.includes(statement))return s;
  assert(count(s,anchor)===1,`import anchor missing or repeated: ${anchor}`);
  return s.replace(anchor,anchor+'\n'+statement);
};
function patchRemoteRead(s, name, replacement, expectedFetch) {
  const startTag='  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");';
  const endTag='  const params = request.nextUrl.searchParams;';
  const a=s.indexOf(startTag), b=s.indexOf(endTag,a);
  assert(a>=0&&b>a&&count(s,startTag)===1&&count(s,endTag)===1,`${name} upstream block changed`);
  const before=s.slice(a,b);
  assert(before.includes('async function read(path: string): Promise<unknown>')&&before.includes(expectedFetch),`${name} original read contract changed`);
  assert(before.includes('cache: "no-store"') && before.includes('redirect: "error"'),`${name} existing upstream safety missing`);
  return s.slice(0,a)+replacement+'\n'+s.slice(b);
}
function site(s){
  const sentinel='const privateToken = process.env.SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN ?? "";';
  if(s.includes(sentinel)){
    assert(s.includes('await getSite(nativeRequest)')&&s.includes('readAdminSession'), 'site settings partial patch');return s;
  }
  const startTag='  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");';
  const tail='    const data: unknown = await response.json();';
  const a=s.indexOf(startTag), b=s.indexOf(tail,a);
  assert(a>=0&&b>a&&count(s,startTag)===1&&count(s,tail)===1, 'site read boundaries changed');
  const old=s.slice(a,b+tail.length);
  assert(old.includes('fetch(`${base}/settings/site`, {')&&old.includes('redirect: "error"')&&old.includes('readAdminSession')===false, 'site remote contract differs');
  s=addImport(s,'import { siteSections } from "@/lib/adminSiteSettings";','import { getSite } from "@/lib/localBulk136Settings";');
  const fresh=`  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");
  // Native private settings require a server-only bearer. Never put it in a public env var.
  const privateToken = process.env.SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN ?? "";
  if (privateToken.length < 32 && !base) return json({ message: "The site settings API is not configured." }, 503);
  try {
    let response: Response;
    if (privateToken.length >= 32) {
      const nativeRequest = new NextRequest(new URL("/v2/api/settings/site", request.url), {
        headers: { authorization: \`Bearer \${privateToken}\` },
      });
      response = await getSite(nativeRequest);
    } else {
      // Compatibility only when the private native read token has not been provisioned.
      response = await fetch(\`\${base}/settings/site\`, {
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
      });
    }
    if (!response.ok) throw new Error("Site settings request failed.");
    const data: unknown = await response.json();`;
  return s.replace(old,fresh);
}
function submission(s){
 const sentinel='BULK211: native admin location reads';
 if(s.includes(sentinel)){assert(s.includes('bulk115ByState')&&s.includes('bulk115AllLocations'), 'submission partial patch');return s;}
 s=addImport(s,'import { registrationCategories } from "@/lib/adminSubmissions";','import { bulk115AllLocations, bulk115ByState } from "@/lib/localBulk115Location";');
 const block=`  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");
  // BULK211: native admin location reads; other submission actions remain on compatibility backend.
  async function read(path: string): Promise<unknown> {
    let response: Response;
    if (path === "location/states") response = await bulk115AllLocations("states");
    else if (/^location\\/cities\\/\\d{1,12}$/.test(path)) response = await bulk115ByState(path.slice("location/cities/".length));
    else {
      if (!base) throw new Error("Remote submission records API is not configured.");
      response = await fetch(\`\${base}/\${path}\`, {cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000)});
    }
    if (!response.ok) throw new Error(\`Upstream \${response.status}\`);
    return response.json();
  }`;
 s=patchRemoteRead(s,'submission',block,'fetch(`${base}/${path}`, {');
 const actionAnchor='  const action = params.get("action");';
 assert(count(s,actionAnchor)===1,'submission action anchor missing');
 s=s.replace(actionAnchor, actionAnchor+'\n  if (!base && action !== "states" && action !== "cities") return json({ message: "The records API is not configured." }, 503);');
 return s;
}
function userActivity(s){
 const sentinel='BULK211: native user activity reads';
 if(s.includes(sentinel)){assert(s.includes('userActivityServerSide')&&!s.includes('NEXT_PUBLIC_API_BASE_URL'), 'activity partial patch');return s;}
 s=addImport(s,'import { activityCountFields } from "@/lib/adminUserActivity";','import { countUserActivity, listUserActivity, userActivityByUser, userActivityServerSide } from "@/lib/localBulk148UserActivity";');
 const block=`  // BULK211: native user activity reads, preserving the existing admin signed-cookie check.
  async function read(path: string): Promise<unknown> {
    let response: Response;
    if (path === "/count") response = await countUserActivity();
    else if (path === "") response = await listUserActivity();
    else if (/^\\/user_id\\/\\d{1,12}$/.test(path)) response = await userActivityByUser(path.slice("/user_id/".length));
    else if (path.startsWith("/server-side?")) {
      const nativeRequest = new NextRequest(new URL(\`/v2/api/user_activity\${path}\`, request.url));
      response = await userActivityServerSide(nativeRequest);
    } else response = new Response(null, {status: 400});
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }`;
 return patchRemoteRead(s,'user-activity',block,'fetch(`${base}/user_activity${path}`, {');
}
function userHistory(s){
 const sentinel='BULK211: native history dropdown locations';
 if(s.includes(sentinel)){assert(s.includes('bulk115StatesForCountry')&&s.includes('bulk115ByState'), 'history partial patch');return s;}
 s=addImport(s,'import { userHistorySteps, userHistoryTextFilters } from "@/lib/adminUserHistory";','import { bulk115AllLocations, bulk115ByState, bulk115StatesForCountry } from "@/lib/localBulk115Location";');
 const block=`  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\\/+$/, "");
  // BULK211: native history dropdown locations; signup list/export still use compatibility backend.
  async function read(path: string): Promise<unknown> {
    let response: Response;
    const states = /^location\\/states\\/(\\d{1,12})$/.exec(path);
    const cities = /^location\\/cities\\/(\\d{1,12})$/.exec(path);
    if (path === "location/countries") response = await bulk115AllLocations("countries");
    else if (states) response = await bulk115StatesForCountry(new Request(new URL(\`/v2/api/location/states/\${states[1]}\`, request.url)), states[1]);
    else if (cities) response = await bulk115ByState(cities[1]);
    else {
      if (!base) throw new Error("Remote signup history API is not configured.");
      response = await fetch(\`\${base}/\${path}\`, {cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000)});
    }
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }`;
 s=patchRemoteRead(s,'user-history',block,'fetch(`${base}/${path}`, {');
 const actionAnchor='  const action = params.get("action");';
 assert(count(s,actionAnchor)===1,'history action anchor missing');
 s=s.replace(actionAnchor,actionAnchor+'\n  if (!base && !["countries", "states", "cities"].includes(action ?? "")) return json({ message: "The user history API is not configured." }, 503);');
 return s;
}
function main(){
  assert(existsSync(join(root,'package.json')),'Run from Next.js root');
  for(const path of Object.values(paths))assert(existsSync(join(root,path)),`missing ${path}`);
  for(const p of ['src/lib/localBulk136Settings.ts','src/lib/localBulk148UserActivity.ts','src/lib/localBulk115Location.ts'])assert(existsSync(join(root,p)),`missing native helper ${p}`);
  const settings=read('src/lib/localBulk136Settings.ts');
  assert(/export async function getSite\s*\(/.test(settings)&&settings.includes('SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN'),'private settings read gate missing');
  const activity=read('src/lib/localBulk148UserActivity.ts');
  for(const name of ['countUserActivity','listUserActivity','userActivityByUser','userActivityServerSide'])assert(new RegExp(`export async function ${name}\\s*\\(`).test(activity), `native helper ${name} missing`);
  const locations=read('src/lib/localBulk115Location.ts');
  for(const name of ['bulk115AllLocations','bulk115ByState','bulk115StatesForCountry'])assert(new RegExp(`export async function ${name}\\s*\\(`).test(locations),`location helper ${name} missing`);
  for(const [name,p] of Object.entries(paths)){
    const s=read(p);assert(s.includes('readAdminSession(request.cookies.get(adminSessionCookie)?.value)') && s.includes('export async function GET'),`${name} admin auth guard/GET missing`);
  }
  const before=new Map(modified.map(name=>[paths[name],read(paths[name])]));
  const updated=new Map([[paths['site-settings-data'],site(before.get(paths['site-settings-data']))],
    [paths['submission-data'],submission(before.get(paths['submission-data']))],
    [paths['user-activity-data'],userActivity(before.get(paths['user-activity-data']))],
    [paths['user-history-data'],userHistory(before.get(paths['user-history-data']))]]);
  for(const [p,s] of updated){
    const eol=before.get(p).includes('\r\n')?'\r\n':'\n';
    updated.set(p,s.replace(/\r\n|\r|\n/g,eol));
  }
  const changed=[...updated].filter(([p,s])=>s!==before.get(p));
  const write=(p,s)=>writeFileSync(join(root,p),s,'utf8');
  try {
    for(const [p,s] of changed)write(p,s);
    for(const command of [['--test','scripts/bulk211-contract.test.mjs'], ['scripts/bulk211-audit.mjs'],['scripts/compare-bulk211-readonly.mjs']]){
      const r=spawnSync(process.execPath,command,{cwd:root,stdio:'inherit',env:process.env});
      if(r.error || r.status!==0)throw Error(`Failed ${command.join(' ')} (${r.error?.message||r.status})`);
    }
    console.log(`BULK211: ${changed.length} source files patched; ${Object.keys(paths).length} admin routes reviewed; no writes or HTTP performed.`);
  }catch(error){for(const [p] of changed)write(p,before.get(p));console.error('BULK211: source edits rolled back in memory.');throw error;}
}
main();
