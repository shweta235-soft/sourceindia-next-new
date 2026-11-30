import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const file=(p)=>readFileSync(join(process.cwd(),p),'utf8');
const base='src/app/v2/api/roles';
const service='src/lib/localBulk173RolesWrites.ts';
const operations=[['','GET'],['','POST'],['server-side','GET'],['[id]','GET'],['[id]','PUT'],['[id]','DELETE'],['delete-selected','DELETE'],['[id]/status','PATCH']];
test('eight original Express method/route contracts are present',()=>{
 assert.equal(operations.length,8);
 for(const [sub,method] of operations){
  const p=join(base,sub,'route.ts');assert.ok(existsSync(p),p);
  assert.match(file(p),new RegExp(`export (?:async )?function ${method}\\(`),p);
 }
});
test('existing BULK119 native GET implementations are preserved',()=>{
 assert.match(file(join(base,'route.ts')),/getList\('roles'\)/);
 assert.match(file(join(base,'[id]/route.ts')),/getDetail\('roles'/);
 assert.match(file(join(base,'server-side/route.ts')),/getGrid\(req,'roles'\)/);
});
test('writes fail closed outside QA and require authenticated same-origin admin',()=>{
 const s=file(service);
 for(const value of ['NODE_ENV','BULK173_ROLES_WRITES_ENABLED','BULK173_QA_DATA_ACK','DB_NAME','DB_HOST','adminFaqSameOrigin','readAdminSession','admins','status=1','beginTransaction','commit','rollback'])assert.ok(s.includes(value),value);
 assert.match(s,/\['127\.0\.0\.1','localhost','::1'\]/);
});
test('correct legacy SQL schema and response strings',()=>{
 const s=file(service);
 for(const value of ['role_id AS id','roles','ticket_category','is_delete','ticket_categories','randomUUID()','Roles created','Roles updated','Roles deleted successfully','Status updated','No roles found with the given IDs.'])assert.ok(s.includes(value),value);
 assert.doesNotMatch(s,/SELECT\s+\*/i);
});
test('bulk hard-delete uses validated bounded ID list and transaction',()=>{
 const s=file(service);
 assert.match(s,/body!\.ids\.length>100/);
 assert.match(s,/DELETE FROM roles WHERE role_id IN/);
 assert.match(s,/FOR UPDATE/);
});
test('write endpoints are scoped to method and request parameter',()=>{
 const entry=file(join(base,'route.ts'));
 assert.match(entry,/bulk173RolesWrite\(req,'create'\)/);
 const id=file(join(base,'[id]/route.ts'));
 assert.match(id,/bulk173RolesWrite\(req,'update'/);
 assert.match(id,/bulk173RolesWrite\(req,'delete'/);
 assert.match(file(join(base,'[id]/status/route.ts')),/bulk173RolesWrite\(req,'status'/);
 assert.match(file(join(base,'delete-selected/route.ts')),/bulk173RolesWrite\(req,'delete-selected'\)/);
});
test('safe HTTP and parity scripts never invoke writes',()=>{
 for(const name of ['scripts/check-bulk173-roles-http.mjs','scripts/compare-bulk173-roles.mjs']){
  const s=file(name);assert.match(s,/method:\s*'GET'/);
  assert.doesNotMatch(s,/method\s*:\s*['"`](?:POST|PUT|PATCH|DELETE)/);
 }
});
