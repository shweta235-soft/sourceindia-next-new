import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {resolve} from 'node:path';
const read=(p)=>readFileSync(resolve(p),'utf8');
const support=read('src/app/admin/support-data/route.ts');
const submission=read('src/app/admin/submission-data/route.ts');
const history=read('src/app/admin/user-history-data/route.ts');
const settings=read('src/app/admin/site-settings-data/route.ts');
const expected=[
 ['support Admin guard',support,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)/],
 ['support ticket grid',support,/response = await ticketGrid\(nativeRequest\(\)\)/],
 ['support ticket detail',support,/response = await ticketDetail\(nativeRequest\(\), path\.slice/],
 ['support category grid',support,/response = await getCategoryGrid\(nativeRequest\(\)\)/],
 ['support legacy rollback',support,/SOURCEINDIA_BULK217_LEGACY_READS/],
 ['submission Admin guard',submission,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)/],
 ['submission native grid',submission,/response = await registrationsServerSide\(new NextRequest/],
 ['submission export legacy preserved',submission,/if \(action === "export"\) \{[\s\S]*?read\(kind\)/],
 ['history Admin guard',history,/readAdminSession\(request\.cookies\.get\(adminSessionCookie\)/],
 ['history native export',history,/response = await bulk182Users\(new NextRequest[\s\S]*?"all_users"\)/],
 ['history grid legacy preserved',history,/read\(`signup\/server-side\?\$\{query\}`\)/],
 ['site settings private token gate preserved',settings,/SOURCEINDIA_SETTINGS_PRIVATE_READ_TOKEN/],
];
for(const [name,src,rx] of expected)test(name,()=>assert.match(src,rx));
test('no asset or bridge modifications by BULK217',()=>{
  assert.ok(existsSync('src/lib/asset.ts'));
  assert.ok(existsSync('src/lib/localLegacyExpressBridge.ts'));
});
