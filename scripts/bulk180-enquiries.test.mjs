import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';

const root=process.cwd();
const get=(p)=>readFileSync(resolve(root,p),'utf8');
const src='legacy/sourceindia-express/routes/enquiriesRoutes.js';
const read='src/lib/localBulk180EnquiriesReads.ts';
const write='src/lib/localBulk180EnquiriesWrites.ts';
const list=[
 ['GET','by-enquiry'],['POST','prove-enquiry'],['GET','awarded'],['GET','accept'],
 ['GET','messages'],['GET','all-leads'],['POST','send-message'],['GET','shortlisted'],
 ['GET','chart'],['DELETE','delete-selected'],
];

test('BULK180 original Express route inventory contains all ten method/path registrations',()=>{
 assert.ok(existsSync(src));const code=get(src);
 assert.equal((code.match(/router\.(?:get|post|put|patch|delete)\s*\(/g)||[]).length,30);
 for(const [method,path] of list){assert.match(code,new RegExp(`router\\.${method.toLowerCase()}\\(\\s*['\"]/${path}['\"]`));}
});
test('original controllers retain all ten exact handler names',()=>{
 const original='legacy/sourceindia-express/controllers/enquiriesController.js';
 assert.ok(existsSync(original),original);
 const code=get(original);
 for(const handler of ['getEnquiriesByEnquiryServerSide','dashboardEnquiryProve','getAwardedEnquiries','getAcceptEnquiries','getMessageenquiries','getAllLeads','postSendMessage','getShortlistedenquiries','getEnquiryChartData','deleteSelectedEnquiries'])assert.ok(code.includes('exports.'+handler+' ='),handler);
});
test('BULK180 adds exactly ten original-shape native route handlers',()=>{
 for(const [method,path] of list){
  const filepath=`src/app/v2/api/enquiries/${path}/route.ts`;
  assert.ok(existsSync(filepath),filepath);
  assert.match(get(filepath),new RegExp(`export async function ${method}\\(`));
  assert.match(get(filepath),new RegExp(`'${path}'`));
 }
});
test('seven GET operations call only read service',()=>{
 const source=get(read);
 for(const method of ['by-enquiry','awarded','accept','messages','all-leads','shortlisted','chart'])assert.ok(source.includes(`'${method}'`));
 for(const [method,path] of list.filter(([m])=>m==='GET')){
  const route=get(`src/app/v2/api/enquiries/${path}/route.ts`);
  assert.match(route,/bulk180Read\(/);assert.doesNotMatch(route,/bulk180Write\(/);
 }
 assert.doesNotMatch(source,/\b(?:INSERT INTO|UPDATE enquiries SET|DELETE FROM)\b/i);
});
test('read SQL is explicitly parameterized; date/chart and child data have native implementation',()=>{
 const s=get(read);
 for(const keyword of ['enquiry_users','user_messages','enquiry_messages','seller_categories','GROUP_CONCAT','is_delete=0','DATE(created_at)','filteredRecords','totalRecords','isAll','shortlist','No Enquiry Awarded.'])assert.ok(s.includes(keyword),keyword);
 assert.match(s,/db\.execute<Row\[\]>\(sql,bindings\)/);
 assert.match(s,/ORDER BY .* LIMIT \?/s);
});
test('QA writes fail closed for production, remote DB, wrong DB ACK, missing admin, cross origin',()=>{
 const s=get(write);
 for(const token of ["NODE_ENV==='production'",'BULK180_WRITES_ENABLED','BULK180_QA_DB_ACK','localhost','127.0.0.1','readAdminSession',"headers.get('origin')","await connection.beginTransaction()"])assert.ok(s.includes(token),token);
});
test('exact original write semantics are implemented transactionally',()=>{
 const s=get(write);
 for(const token of ['enquiry_users SET enquiry_status','enquiries SET status','No base message found','INSERT INTO user_messages','enquiries SET is_delete=1','Please provide an array of IDs to update.','marked as deleted.','FOR UPDATE','connection.release()'])assert.ok(s.includes(token),token);
 assert.doesNotMatch(s,/501|TODO|Not implemented|throw new Error\(['\"]TODO/);
});
test('no unsupported file upload or outbound email occurs during install/route execution',()=>{
 const s=get(read)+'\n'+get(write);
 for(const token of ['sendMail(','nodemailer','unlinkSync(','writeFileSync(','rmSync('])assert.ok(!s.includes(token),token);
});
test('existing BULK179 native code required but never overwritten by this batch',()=>{
 for(const p of ['src/lib/localBulk179Enquiries.ts','src/lib/localBulk179OpenEnquiryWrites.ts','src/app/v2/api/enquiries/by-user/route.ts','src/app/v2/api/enquiries/lead-count/route.ts'])assert.ok(existsSync(p),p);
});
