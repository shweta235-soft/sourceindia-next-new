import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,existsSync } from 'node:fs';
const r=readFileSync('src/app/admin/user-history-data/route.ts','utf8');
const h=readFileSync('src/lib/localBulk182Users.ts','utf8');
const f=readFileSync('src/lib/localBulk221HistoryFilter.ts','utf8');
const report=JSON.parse(readFileSync('migration/reports/bulk221-history-filters.json','utf8'));
const expected=['active_seller','inactive_seller','not_completed_seller','not_approve_seller','delete_seller','active_buyer','inactive_buyer','not_approve_buyer','delete_buyer'];
const block=f.match(/export const BULK221_HISTORY_BUCKETS[^=]*=\s*(\{[\s\S]*?\n\});/);
assert.ok(block,'bucket map should be a literal JSON-compatible map');
const buckets=JSON.parse(block[1]);
const objectMatches=(bucket,user)=>buckets[bucket].every(([key,n])=>user[key]===n);

test('all 9 UI dropdown values are implemented, no unknown filter accepted',()=>{
 assert.deepEqual(Object.keys(buckets),expected);
 for(const k of expected)assert.ok(r.includes('userHistorySteps')&&f.includes('"'+k+'"'));
 assert.match(f,/if\(!group\) return false/);
});
test('known SQL identifiers are allowlisted and values bound',()=>{
 for(const [key,group] of Object.entries(buckets)){
  assert.ok(group.length>=2,key);
  assert.equal(group[0][0],'is_seller');
  assert.equal(group[1][0],'is_delete');
  for(const [c,n] of group){assert.ok(['is_seller','is_delete','status','is_approve','is_complete','member_role'].includes(c),c);assert.ok(n===0||n===1,key);}
 }
 assert.match(f,/u\.\$\{column\}=\?/);
 assert.match(f,/params:group\.map/);
});
test('seller status categories follow native Seller grid flags',()=>{
 const base={is_seller:1,is_delete:0,status:1,member_role:1,is_complete:1,is_approve:1};
 assert.ok(objectMatches('active_seller',base));
 assert.ok(objectMatches('inactive_seller',{...base,status:0}));
 assert.ok(objectMatches('not_completed_seller',{...base,is_complete:0,is_approve:0}));
 assert.ok(objectMatches('not_approve_seller',{...base,is_approve:0}));
 assert.ok(objectMatches('delete_seller',{...base,is_delete:1}));
 assert.equal(objectMatches('active_seller',{...base,is_delete:1}),false);
});
test('buyer status categories follow native Buyer count/grid flags',()=>{
 const base={is_seller:0,is_delete:0,status:1,is_complete:1,member_role:1,is_approve:1};
 assert.ok(objectMatches('active_buyer',base));
 assert.ok(objectMatches('inactive_buyer',{...base,status:0}));
 assert.ok(objectMatches('not_approve_buyer',{...base,is_approve:0}));
 assert.ok(objectMatches('delete_buyer',{...base,is_delete:1}));
 assert.equal(objectMatches('active_buyer',{...base,is_delete:1}),false);
});
test('native handler uses one shared predicate for both SQL filtered count and row query',()=>{
 assert.match(h,/bulk221HistoryPredicate\(sp\.get\('mail_type'\)\)/);
 assert.match(h,/where\.push\(bucket\.sql\);params\.push\(\.\.\.bucket\.params\)/);
 assert.match(h,/COUNT\(\*\) AS total FROM users u'\+joins\+filters\.where,filters\.params/);
 assert.match(h,/ORDER BY \$\{order\}, u\.user_id DESC LIMIT \? OFFSET \?/);
});
test('steps uses u.step safely and deterministic id tie-breaker',()=>{
 assert.match(h,/steps:'u\.step'/);
 assert.match(h,/allowedSort\[sortBy\]/);
 assert.match(h,/u\.user_id DESC LIMIT/);
 assert.match(r,/"steps"/);
});
test('native history selected for mail_type and steps sort; old legacy exclusion removed',()=>{
 assert.match(r,/path\.startsWith\("signup\/server-side\?"\)\)/);
 assert.doesNotMatch(r,/!request\.nextUrl\.searchParams\.get\("mail_type"\)/);
 assert.doesNotMatch(r,/params\.get\("sortBy"\) !== "steps"/);
 assert.match(r,/SOURCEINDIA_BULK220_LEGACY_READS !== "1"/);
});
test('admin auth before all reads; minimal public UI columns preserved',()=>{
 assert.ok(r.indexOf('readAdminSession(')<r.indexOf('async function read('));
 for(const k of ['steps','is_approve','is_delete','is_complete','member_role','role'])assert.ok(r.includes('"'+k+'"'),k);
 for(const k of ['steps:v.step','role:Number(v.is_seller)','is_approve:v.is_approve','is_delete:v.is_delete','is_complete:v.is_complete'])assert.ok(h.includes(k),k);
 assert.doesNotMatch(h.match(/function mappedServer\([\s\S]*?\}\}/)?.[0]||'',/real_password|remember_token|password:/);
});
test('Admin UI scanned and report tracks source verification and parity limits',()=>{
 assert.ok(report.local_admin_page_candidates.length>0);
 assert.ok(report.local_admin_page_candidates.some(x=>x.signals.length>0));
 assert.equal(report.page_scan_scope,'src/');
 assert.equal(report.shared_history_helper_verified,true);
 assert.equal(typeof report.admin_page_direct_link_verified,'boolean');
 assert.equal(report.no_database_writes,true);
 assert.equal(report.no_legacy_bridge_changes,true);
 assert.match(report.contract_note,/NOT VERIFIED/);
});
