/** BULK232 repair: native report countries + signed Admin site settings. No DB writes. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd();
const paths={
  reports:'src/lib/adminReports.ts',
  settings:'src/lib/localBulk136Settings.ts',
  adapter:'src/app/admin/site-settings-data/route.ts',
};
const original={};
for(const [name,file] of Object.entries(paths)){
  const full=join(root,file);
  assert.ok(existsSync(full),`BULK232 SAFE STOP: source missing: ${file}`);
  original[name]=readFileSync(full,'utf8');
}
function one(text,regex,label){
  const matches=[...text.matchAll(new RegExp(regex.source,regex.flags.includes('g')?regex.flags:regex.flags+'g'))];
  assert.equal(matches.length,1,`BULK232 SAFE STOP: ${label}: expected exactly one source anchor, observed ${matches.length}`);
}
function eol(text){return text.includes('\r\n')?'\r\n':'\n';}
function patchReports(source){
  assert.match(source,/export\s+const\s+reportSources\s*=/,'BULK232 SAFE STOP: reportSources missing');
  if(/^\s*countries\s*:\s*\{\s*path\s*:\s*['"]location\/countries['"]/m.test(source))return source;
  assert.ok(!/^\s*countries\s*:/m.test(source),'BULK232 SAFE STOP: conflicting countries source already defined');
  const anchor=/^[ \t]*states\s*:\s*\{\s*path\s*:\s*['"]location\/states\/101['"][^\r\n]*\},\s*$/m;
  one(source,anchor,'reportSources states');
  const match=source.match(anchor);
  const indent=match[0].match(/^[ \t]*/)[0];
  const entry=`${indent}countries: { path: "location/countries", fields: ["id", "name"] },`;
  return source.replace(anchor,entry+eol(source)+match[0]);
}
function patchSettings(source){
  assert.match(source,/export\s+async\s+function\s+getSite\s*\(/,'BULK232 SAFE STOP: private token route missing');
  assert.match(source,/function\s+readGate\s*\(/,'BULK232 SAFE STOP: private read guard missing');
  assert.match(source,/async\s+function\s+formatted\s*\(/,'BULK232 SAFE STOP: settings DB reader missing');
  if(/export\s+async\s+function\s+getSiteForSignedAdmin\s*\(/.test(source)){
    assert.match(source,/readAdminSession\s*\(/,'BULK232 SAFE STOP: existing Admin reader missing auth guard');
    return source;
  }
  const imp=/^import\s+type\s+\{\s*NextRequest\s*\}\s+from\s+['"]next\/server['"];?\s*$/m;
  one(source,imp,'NextRequest import in localBulk136Settings');
  const newImport="import {adminSessionCookie, readAdminSession} from '@/lib/adminSession';";
  assert.ok(!source.includes(newImport),'BULK232 SAFE STOP: existing helper import without function');
  source=source.replace(imp,m=>m+eol(source)+newImport);
  const helper=[
    '',
    '/** BULK232_REPAIR: Server-side Admin-only settings read; public getSite retains its bearer gate. */',
    'export async function getSiteForSignedAdmin(req:NextRequest):Promise<Response>{',
    '  if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))',
    "    return Response.json({message:'Admin authorization required.'},{status:401,headers:{'Cache-Control':'private, no-store'}});",
    '  try {',
    "    return Response.json(await formatted('site_settings'),{headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});",
    '  } catch {',
    "    return Response.json({message:'Native site settings unavailable.'},{status:503,headers:{'Cache-Control':'private, no-store'}});",
    '  }',
    '}',
  ].join(eol(source));
  return source.replace(/\s*$/,eol(source))+helper.trimStart()+eol(source);
}
function patchAdapter(source){
  assert.match(source,/readAdminSession\s*\(/,'BULK232 SAFE STOP: Admin adapter guard absent');
  assert.match(source,/privateToken\.length\s*>=\s*32/,'BULK232 SAFE STOP: private-token path missing');
  if(/response\s*=\s*await\s+getSiteForSignedAdmin\s*\(request\)/.test(source)){
    assert.match(source,/import\s*\{[^}]*getSiteForSignedAdmin[^}]*\}/,'BULK232 SAFE STOP: direct read import missing');
    return source;
  }
  const imp=/^import\s*\{\s*getSite\s*\}\s*from\s*['"]@\/lib\/localBulk136Settings['"];?\s*$/m;
  one(source,imp,'settings handler import');
  source=source.replace(imp,"import { getSite, getSiteForSignedAdmin } from '@/lib/localBulk136Settings';");
  const fallback=/response\s*=\s*await\s+nativeAdminGet\s*\(\s*request\s*,\s*[`'"]settings\/site[`'"]\s*,\s*\{[^{}]*\}\s*\)\s*;/m;
  one(source,fallback,'site settings legacy private-token fallback');
  source=source.replace(fallback,'response = await getSiteForSignedAdmin(request);');
  source=source.replace(/^[ \t]*import\s*\{\s*nativeAdminGet\s*\}\s*from\s*['"]@\/lib\/localBulk224NativeAdminGet['"];?\s*\r?\n/m,'');
  assert.ok(!/nativeAdminGet\s*\(/.test(source),'BULK232 SAFE STOP: unexpected extra nativeAdminGet in settings adapter');
  source=source.replace('Compatibility only when the private native read token has not been provisioned.', 'Signed Admin-only DB read when a separate private bearer has not been provisioned.');
  source=source.replace(/^[ \t]*const base = ["']\/v2\/api["'];\s*\r?\n/m,'');
  source=source.replace(/^[ \t]*if\s*\(privateToken\.length\s*<\s*32\s*&&\s*!base\)[^\r\n]*\r?\n/m,'');
  assert.match(source,/getSiteForSignedAdmin\(request\)/,'BULK232 SAFE STOP: missing signed reader call');
  return source;
}
const updated={reports:patchReports(original.reports),settings:patchSettings(original.settings),adapter:patchAdapter(original.adapter)};
// Preflight all files before modifying any. Atomic per-file writes, full rollback if any filesystem step fails.
const changed=[];
try{
  for(const key of Object.keys(paths)){
    if(updated[key]===original[key])continue;
    const dest=join(root,paths[key]);
    writeFileSync(dest,updated[key],'utf8'); changed.push(key);
  }
  const fresh=Object.fromEntries(Object.entries(paths).map(([key,p])=>[key,readFileSync(join(root,p),'utf8')]));
  assert.match(fresh.reports,/countries:\s*\{\s*path:\s*["']location\/countries["']/);
  assert.match(fresh.settings,/getSiteForSignedAdmin/);
  assert.match(fresh.adapter,/getSiteForSignedAdmin\(request\)/);
  assert.match(fresh.settings,/function readGate/);
  assert.match(fresh.adapter,/readAdminSession/);
  console.log(`BULK232 REPAIR applied: files changed=${changed.length}; countries options + signed Admin-only site settings; public bearer guard preserved.`);
}catch(error){
  for(const key of changed)writeFileSync(join(root,paths[key]),original[key],'utf8');
  throw error;
}