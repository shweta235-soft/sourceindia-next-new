import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const root=process.cwd();
const source=name=>readFileSync(join(root,`src/app/admin/${name}/route.ts`),'utf8');
const has=(s,t)=>assert.ok(s.includes(t),`Missing ${t}`);
const auth=s=>{has(s,'readAdminSession(request.cookies.get(adminSessionCookie)?.value)');has(s,'export async function GET');};

test('site settings: native getSite uses private server token, with unchanged admin session boundary',()=>{
 const s=source('site-settings-data');auth(s);
 has(s,'import { getSite } from "@/lib/localBulk136Settings";');
 has(s,'SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN');has(s,'await getSite(nativeRequest)');
 has(s,'privateToken.length >= 32');has(s,'privateToken.length < 32 && !base');
 has(s,'fetch(`${base}/settings/site`');
 assert.ok(!s.includes('NEXT_PUBLIC_SETTINGS_PRIVATE_READ_TOKEN'));
});
test('submission: native location dropdowns without changing other records fallback',()=>{
 const s=source('submission-data');auth(s);
 has(s,'bulk115AllLocations("states")');has(s,'bulk115ByState(path.slice("location/cities/".length))');
 has(s,'action !== "states" && action !== "cities"');has(s,'fetch(`${base}/${path}`');
});
test('user activity: 4 action families are native and remote base is eliminated',()=>{
 const s=source('user-activity-data');auth(s);
 for(const action of ['countUserActivity()', 'listUserActivity()', 'userActivityByUser(', 'userActivityServerSide(']) has(s,action);
 assert.ok(!s.includes('NEXT_PUBLIC_API_BASE_URL'),'User activity must no longer use remote base');
 has(s,'const params = request.nextUrl.searchParams;');
});
test('user history: location choices native; signup list and export intentionally remain compatibility',()=>{
 const s=source('user-history-data');auth(s);
 for(const action of ['bulk115AllLocations("countries")','bulk115StatesForCountry(','bulk115ByState(']) has(s,action);
 has(s,'fetch(`${base}/${path}`');has(s,'read("signup/all_users")');has(s,'read(`signup/server-side?${query}`)');
});
test('support: no speculative rewrite, preserves auth and existing action mapping',()=>{
 const s=source('support-data');auth(s);
 has(s,'const base = process.env.NEXT_PUBLIC_API_BASE_URL');
 has(s,'"ticket_categories"');has(s,'"tickets"');
 assert.ok(!s.includes('SOURCEINDIA_TICKET_LEGACY_WRITES_ENABLED=1'));
});
test('native exports and safety boundaries exist',()=>{
 const helper=p=>readFileSync(join(root,p),'utf8');
 const settings=helper('src/lib/localBulk136Settings.ts');
 has(settings,'SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN');has(settings,'export async function getSite');
 const activity=helper('src/lib/localBulk148UserActivity.ts');
 for(const name of ['countUserActivity','listUserActivity','userActivityByUser','userActivityServerSide'])has(activity,`export async function ${name}`);
 const location=helper('src/lib/localBulk115Location.ts');
 for(const name of ['bulk115AllLocations','bulk115ByState','bulk115StatesForCountry'])has(location,`export async function ${name}`);
});
