/** BULK181: single fast source+contract test. Safe: no DB/network writes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const root=process.cwd();
const read=p=>readFileSync(join(root,p),'utf8');
const routesRoot='src/app/v2/api/enquiries/';
const expected=[
 ['GET','[enquiry_number]','/:enquiry_number','getEnquiriesByNumber'],
 ['GET','[enquiry_number]/next','/:enquiry_number/next','getNextUnapprovedEnquiry'],
 ['GET','[enquiry_number]/previous','/:enquiry_number/previous','getPreviousUnapprovedEnquiry'],
 ['DELETE','[enquiry_number]','/:id','deleteEnquiries'],
 ['PATCH','[enquiry_number]/delete_status','/:id/delete_status','updateEnquiriesDeleteStatus'],
 ['PATCH','[enquiry_number]/account_status','/:id/account_status','updateEnquiriesApproveStatus'],
 ['POST','verify','/verify','verifyEmail'],
 ['POST','resend-otp','/resend-otp','resendOtp'],
 ['POST','submit-otp','/submit-otp','submitOtp'],
 ['POST','store','/store','storeEnquiry'],
];
const original='legacy/sourceindia-express/routes/enquiriesRoutes.js';
const controller='legacy/sourceindia-express/controllers/enquiriesController.js';
test('Original Express registrations and handlers match all ten routes',()=>{
 assert.ok(existsSync(original)&&existsSync(controller),'Original Express reference required');
 const source=read(original),impl=read(controller);
 assert.equal((source.match(/router\.(get|post|put|patch|delete)\s*\(/g)||[]).length,30);
 for(const [method,,path,handler] of expected){
  assert.match(source,new RegExp('router\\.'+method.toLowerCase()+'\\(\\s*[\\\'\"]'+path.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'[\\\'\"]'));
  assert.ok(impl.includes('exports.'+handler+' ='),handler);
 }
});
test('All ten method exports exist in native route files',()=>{
 assert.equal(expected.length,10);
 for(const [method,dir] of expected){const file=routesRoot+dir+'/route.ts';assert.ok(existsSync(file),file);assert.match(read(file),new RegExp('export async function '+method+'\\('),file);}
});
test('Native implementation calls complete service methods, no placeholder responses',()=>{
 const targets=['src/lib/localBulk181EnquiriesReads.ts','src/lib/localBulk181EnquiriesWrites.ts','src/lib/localBulk181EnquiriesMail.ts'];
 for(const f of targets){assert.ok(existsSync(f),f);assert.doesNotMatch(read(f),/\b501\b|NOT_IMPLEMENTED|TODO:|throw new Error\(['"]Not implemented/i);}
 assert.match(read(targets[0]),/export async function bulk181Read/);
 assert.match(read(targets[1]),/export async function bulk181Write/);
});
test('Every runtime write requires QA database and origin protections',()=>{
 const s=read('src/lib/localBulk181EnquiriesWrites.ts');
 for(const marker of ['BULK181_WRITES_ENABLED','BULK181_QA_DB_ACK',"p.NODE_ENV==='production'",'readAdminSession','req.headers.get(\'origin\')','BULK181_QA_PUBLIC_OTP_ENABLED'])assert.ok(s.includes(marker),marker);
 assert.match(s,/await c\.beginTransaction\(\)/);
 assert.match(s,/await c\.rollback\(\)/);
 assert.match(s,/c\.release\(\)/);
});
test('OTP is bounded, hashed, single-use and not reflected to clients',()=>{
 const s=read('src/lib/localBulk181EnquiriesWrites.ts');
 for(const marker of ['createHmac','timingSafeEqual','randomInt(1000,10000)','B181$','is_otp=1,is_email_verify=1','otp=NULL','attempts>=5'])assert.ok(s.includes(marker),marker);
 assert.doesNotMatch(s,/return response\(\{\s*otp/);
});
test('Outbound email is routed only to loopback QA sink, never external SMTP',()=>{
 const s=read('src/lib/localBulk181EnquiriesMail.ts');
 for(const marker of ["'localhost'","'127.0.0.1'","'::1'",'BULK181_QA_MAIL_SINK','X-SourceIndia-QA-Original-Recipient','deliverQaMail'])assert.ok(s.includes(marker),marker);
});
test('Legacy enquiry writes operate using bound SQL and preserve required business relationships',()=>{
 const s=read('src/lib/localBulk181EnquiriesWrites.ts');
 for(const marker of ['INSERT INTO enquiries','INSERT INTO enquiry_users','INSERT INTO enquiry_messages','INSERT INTO user_messages','UPDATE company_info','UPDATE users','UPDATE enquiries SET is_delete=1','UPDATE enquiry_users SET is_delete=1','UPDATE enquiries SET is_approve=?'])assert.ok(s.includes(marker),marker);
 assert.match(s,/execute\(c,'DELETE FROM enquiries WHERE enquiry_id=\?'/);
});
test('GET navigation is descending and has no write SQL',()=>{
 const s=read('src/lib/localBulk181EnquiriesReads.ts');
 assert.match(s,/ORDER BY enquiry_id \$\{order\} LIMIT 1/);
 assert.match(s,/is_approve=0 AND is_delete=0/);
 assert.doesNotMatch(s,/\b(?:INSERT|UPDATE|DELETE)\s+(?:INTO|FROM|users|enquiries)/i);
});
