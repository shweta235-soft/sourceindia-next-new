import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {cases,checkPayload,normalizeSessionCookie,safeLocalBase} from './bulk232-response-contracts.mjs';
const read=f=>readFileSync(f,'utf8');
test('all 11 signed Admin endpoints present and only GET is tested',()=>{
 assert.equal(cases.length,11);assert.equal(new Set(cases.map(x=>x.path)).size,11);
 for(const c of cases){assert.ok(c.path.startsWith('/admin/'));assert.ok(!c.path.includes('export=1'));const file='src/app/admin/'+c.path.split('/')[2].split('?')[0]+'/route.ts';assert.ok(existsSync(file),file);const src=read(file);assert.match(src,/readAdminSession\s*\(/);assert.match(src,/adminSessionCookie/);assert.match(src,/export\s+async\s+function\s+GET\s*\(/);}
});
test('all Admin adapters use BULK224 native-only route dispatch or direct native functions',()=>{
 for(const c of cases){const f='src/app/admin/'+c.path.split('/')[2].split('?')[0]+'/route.ts';const src=read(f);assert.doesNotMatch(src,/NEXT_PUBLIC_API_BASE_URL|fetch\s*\(/,f);}
 const helper=read('src/lib/localBulk224NativeAdminGet.ts');assert.match(helper,/Native GET endpoint not registered/);assert.doesNotMatch(helper,/legacyExpressBridgeRequest|localLegacyExpressBridge|\bfetch\s*\(/);
});
test('BULK225 catch-all and direct bridge retain master deny guard',()=>{
 const a=read('src/app/v2/api/[...legacy]/route.ts');const b=read('src/lib/localLegacyExpressBridge.ts');
 assert.match(a,/SOURCEINDIA_LEGACY_BRIDGE_ENABLED/);assert.match(b,/SOURCEINDIA_LEGACY_BRIDGE_ENABLED/);
 for(const method of ['GET','HEAD','OPTIONS','POST','PUT','PATCH','DELETE'])assert.match(a,new RegExp('export\\s+const\\s+'+method+'\\s*=\\s*defaultDeny'));
});
test('native manifest contains representatives of all eleven actions',()=>{
 const source=read('src/lib/localBulk224NativeAdminGet.ts');
 for(const name of ['newsletters/server-side','enquiries/server-side','seller_mail_histories/server-side','roles/server-side','buyers/server-side','front_menu','location/countries','settings/site','contacts/server-side','tickets/server-side','signup/server-side'])assert.ok(source.includes('@/app/v2/api/'+name+'/route'),'missing '+name);
});
test('correct response checks: grid, options, front menu, settings',()=>{
 const grid=cases.find(x=>x.key==='roles');assert.equal(checkPayload(grid,{data:[{id:'1',name:'a'}],totalRecords:1,filteredRecords:1}),null);
 assert.match(checkPayload(grid,{data:[],totalRecords:0,filteredRecords:1}),/exceeds/);
 assert.match(checkPayload(grid,{data:[],totalRecords:0}),/missing/);
 assert.equal(checkPayload(cases.find(x=>x.key==='countries'),[{id:'1',name:'India'}]),null);
 assert.equal(checkPayload(cases.find(x=>x.key==='front-menu'),{rows:[],headerCount:0,footerCount:0}),null);
 assert.equal(checkPayload(cases.find(x=>x.key==='site-settings'),{site_name:'Example'}),null);
 assert.match(checkPayload(cases.find(x=>x.key==='site-settings'),{smtp_password:'secret'}),/secret/);
});
test('signed cookie and request destination cannot leak to remote host',()=>{
 assert.equal(safeLocalBase('http://127.0.0.1:3000'),'http://127.0.0.1:3000');
 assert.throws(()=>safeLocalBase('https://example.com/'));
 assert.throws(()=>safeLocalBase('http://127.0.0.1:3000/remote'));
 assert.throws(()=>normalizeSessionCookie('malformed'));
 assert.equal(normalizeSessionCookie('abcdefgh.abcdefgh'),'si_admin_session=abcdefgh.abcdefgh');
});
test('authenticated checker never prints or stores session cookie or admin row values',()=>{
 const src=read('scripts/check-bulk232-authenticated.mjs');
 assert.doesNotMatch(src,/writeFile|appendFile|console\.log\([^\n]*(?:body|cookie|payload|data\b)/i);
 assert.match(src,/redirect:\s*'manual'/);assert.match(src,/safeLocalBase/);
});