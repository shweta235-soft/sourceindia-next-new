/** BULK150: static native contract, syntax, and credential safety checks. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const ts=createRequire(import.meta.url)('typescript');
const read=p=>readFileSync(p,'utf8');
const root='src/app/v2/api/sub_admin/';
const expected=[
 ['route.ts','POST','/'],
 ['route.ts','GET','/'],
 ['server-side/route.ts','GET','/server-side'],
 ['count/route.ts','GET','/count'],
 ['delete-selected/route.ts','DELETE','/delete-selected'],
 ['[id]/route.ts','GET','/:id'],
 ['[id]/route.ts','PUT','/:id'],
 ['[id]/route.ts','DELETE','/:id'],
 ['[id]/status/route.ts','PATCH','/:id/status'],
];
test('BULK150 all 9 original Sub Admin method/path signatures have native routes',()=>{
 const source=read('legacy/sourceindia-express/routes/subAdminRoutes.js');
 const registrations=[...source.matchAll(/router\.(get|post|delete|patch|put)\(\s*['"]([^'"]+)['"]/g)];
 assert.equal(registrations.length,9);
 for(const [file,method,path] of expected){
  assert.ok(registrations.some(r=>r[1].toUpperCase()===method&&r[2]===path),method+' '+path);
  assert.ok(existsSync(root+file),'Missing '+root+file);
  assert.ok(read(root+file).includes('export async function '+method+'('),file+':'+method);
 }
});
test('BULK150 TypeScript syntax of all 6 route files and core',()=>{
 for(const file of ['src/lib/localBulk150SubAdmin.ts',...new Set(expected.map(x=>root+x[0]))]){
  const ast=ts.createSourceFile(file,read(file),ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
  assert.equal(ast.parseDiagnostics.length,0,`${file}: ${ast.parseDiagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,' ')).join('; ')}`);
 }
});
test('BULK150 guards protected admin reads and QA-only writes',()=>{
 const text=read('src/lib/localBulk150SubAdmin.ts');
 for(const value of ['authorizedAdminFaq(req)','SOURCEINDIA_SUBADMIN_QA_DB_NAME','SOURCEINDIA_SUBADMIN_QA_TOKEN',
   "SOURCEINDIA_SUBADMIN_QA_WRITES_ENABLED",'SOURCEINDIA_SUBADMIN_QA_READS_ENABLED',
   'timingSafeEqual','qaDb(env)','env.NODE_ENV!==\'production\'','beginTransaction()','rollback()','SELECT DATABASE() AS name']){
  assert.ok(text.includes(value),'Expected guard: '+value);
 }
 for(const name of ['listSubAdmin','subAdminCounts','subAdminDetail','subAdminGrid','createSubAdmin','updateSubAdmin','deleteSubAdmin','deleteSelectedSubAdmin','updateSubAdminStatus']){
  assert.ok(text.includes('export async function '+name+'('),name);
 }
});
test('BULK150 secrets omitted from all SELECT response projections; password only hashed for writes',()=>{
 const text=read('src/lib/localBulk150SubAdmin.ts');
 const fields=text.match(/const fields=`([\s\S]*?)`;/);
 const grid=text.match(/const gridFields=`([\s\S]*?)`;/);
 assert.ok(fields&&grid);
 for(const value of [fields[1],grid[1]]){
  assert.doesNotMatch(value,/\bpassword\b|remember_token|otp|reset_token/i);
 }
 assert.match(text,/bcrypt\.hash\(password,10\)/);
 assert.ok(text.includes('admin_id AS id'));
 assert.ok(text.includes('r.name AS role_name'));
 assert.ok(text.includes("'Cache-Control':'private, no-store'"));
});
test('BULK150 explicit hard-delete remains disabled except isolated QA',()=>{
 const text=read('src/lib/localBulk150SubAdmin.ts');
 const allowedOnly=read('src/app/v2/api/sub_admin/[id]/route.ts');
 assert.ok(text.indexOf('const gate=subAdminWriteGate(req);if(gate)return gate;')!==-1);
 assert.ok(allowedOnly.includes('deleteSubAdmin(req'));
 assert.ok(text.includes('DELETE FROM admins WHERE admin_id=?'));
 assert.ok(text.includes('DELETE FROM admins WHERE admin_id IN'));
});
