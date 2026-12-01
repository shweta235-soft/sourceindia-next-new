import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const mappings=[
 ['patch','/v2/api/open_enquiries/:id/home_status','src/app/v2/api/open_enquiries/[id]/home_status/route.ts','PATCH'],
 ['patch','/v2/api/open_enquiries/:id/delete_status','src/app/v2/api/open_enquiries/[id]/delete_status/route.ts','PATCH'],
 ['post','/v2/api/open_enquiries/send-message','src/app/v2/api/open_enquiries/send-message/route.ts','POST'],
 ['get','/v2/api/enquiries/count','src/app/v2/api/enquiries/count/route.ts','GET'],
 ['get','/v2/api/enquiries/lead-count','src/app/v2/api/enquiries/lead-count/route.ts','GET'],
 ['get','/v2/api/enquiries/user-count','src/app/v2/api/enquiries/user-count/route.ts','GET'],
 ['get','/v2/api/enquiries/','src/app/v2/api/enquiries/route.ts','GET'],
 ['get','/v2/api/enquiries/server-side','src/app/v2/api/enquiries/server-side/route.ts','GET'],
 ['get','/v2/api/enquiries/filtered','src/app/v2/api/enquiries/filtered/route.ts','GET'],
 ['get','/v2/api/enquiries/by-user','src/app/v2/api/enquiries/by-user/route.ts','GET'],
];
const open=read('src/lib/localBulk179OpenEnquiryWrites.ts'),enq=read('src/lib/localBulk179Enquiries.ts');
test('10 exact original Express route-method operations in 10 native files',()=>{
 assert.equal(mappings.length,10);
 for(const [method,route,p,fn] of mappings){
  assert.ok(existsSync(p),`Missing ${p}`);
  const s=read(p);assert.match(s,new RegExp(`export async function ${fn}\\(`));assert.match(s,/runtime='nodejs'/);assert.match(s,/bulk179(OpenWrite|Enquiries)/);
  const split=route.startsWith('/v2/api/open_enquiries')?'/v2/api/open_enquiries':'/v2/api/enquiries';
  const original=route.slice(split.length);
  const source=route.includes('/open_enquiries')?'legacy/sourceindia-express/routes/openEnquiriesRoutes.js':'legacy/sourceindia-express/routes/enquiriesRoutes.js';
  assert.ok(existsSync(source),`Missing original Express reference: ${source}`);
  const content=read(source);
  const escaped=original.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  assert.match(content,new RegExp(`router\\.${method}\\(\\s*['\"]${escaped}['\"]`),`${method} ${route}`);
 }
});
test('native implementation; no legacy bridge, 501, TODO or destructive GET',()=>{
 for(const s of [open,enq]){assert.doesNotMatch(s,/\b501\b|\bTODO\b|localLegacyExpressBridge|legacyExpress/i);}
 for(const p of mappings.filter(v=>v[3]==='GET').map(v=>v[2]))assert.doesNotMatch(read(p),/\b(PUT|PATCH|DELETE|POST)\b/);
});
test('Open Enquiries writes always need QA DB, admin session, same-origin, explicit enablement',()=>{
 for(const x of ['BULK179_WRITES_ENABLED','BULK179_QA_DB_ACK','NODE_ENV','DB_NAME','DB_HOST','readAdminSession','adminSessionCookie','origin'])assert.ok(open.includes(x),x);
 for(const x of ['beginTransaction','commit()','rollback()','FOR UPDATE','INSERT INTO open_enquriychats'])assert.ok(open.includes(x),x);
 assert.match(open,/if\(flag!==0&&flag!==1\)/);
});
test('all 7 GET contract actions and original count fields exist',()=>{
 for(const action of ['count','lead-count','user-count','list','grid','filtered','by-user'])assert.match(enq,new RegExp(`case '${action}'`));
 for(const key of ['getPublic','getApprove','getNotApprove','getDeleted','status1','status2','status0','enquiryFloated','enquirySeen','awerded','acceptCount','shortlisted','totalApproved','openApproved','closedApproved','filteredRecords','totalRecords','isAll'])assert.ok(enq.includes(key),key);
});
test('safe SQL query sorting, binding, fixed identifiers and bounded paging',()=>{
 assert.match(enq,/const sortable:Record<string,string>/);
 assert.match(enq,/const order=sortable\[sortBy\]/);
 assert.match(enq,/page.limit,page.offset/);
 assert.match(enq,/await db.execute<T\[]>\(sql,values\)/);
 assert.doesNotMatch(enq,/SELECT \*|\bpassword\b|\breal_password\b/);
});
test('only one verification script for BULK179',()=>{
 assert.ok(existsSync('scripts/bulk179-open-and-enquiries.test.mjs'));
});
