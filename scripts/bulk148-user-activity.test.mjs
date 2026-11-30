import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const root='src/app/v2/api/user_activity';
const routes=[['route.ts','GET'],['count/route.ts','GET'],['server-side/route.ts','GET'],['user_id/[user_id]/route.ts','GET']];
test('BULK148 native methods cover the original four GET routes',()=>{
 const source=read('legacy/sourceindia-express/routes/userActivityRoutes.js');
 assert.equal((source.match(/router\.get\(/g)||[]).length,4);
 for(const [file,method] of routes)assert.match(read(`${root}/${file}`),new RegExp(`export async function ${method}\\(`));
});
test('BULK148 core implements four handlers and uses parameterized search',()=>{
 const source=read('src/lib/localBulk148UserActivity.ts');
 for(const symbol of ['listUserActivity','countUserActivity','userActivityByUser','userActivityServerSide'])assert.ok(source.includes(`export async function ${symbol}(`),symbol);
 assert.match(source,/LIKE \?/);assert.match(source,/IN \(SELECT DISTINCT user_id FROM user_activity\)/);
 assert.doesNotMatch(source,/\b(?:INSERT|UPDATE|DELETE|REPLACE)\s+(?:INTO|FROM|users|user_activity)/i);
});
test('BULK148 preserves expected user activity fields',()=>{
 const source=read('src/lib/localBulk148UserActivity.ts');
 for(const field of ['user_fname','user_lname','user_type','company_name','user_activity','totalRecords','filteredRecords','UserInactiveStatus','UserActiveStatus','UserApprove','UserDeleted'])assert.ok(source.includes(field),field);
});
