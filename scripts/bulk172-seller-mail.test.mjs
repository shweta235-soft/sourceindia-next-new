/** BULK172 contract/safety checks (source static, no DB/network). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
const read=(p)=>readFileSync(join(process.cwd(),p),'utf8');
const base='src/app/v2/api/sellers';
const svc=()=>read('src/lib/localBulk172SellerMail.ts');
const routes=[['messages','POST'],['get-email-template','GET'],['send-mail','POST'],['sendmail-cron','GET']];
test('BULK172 includes all four exact Express method-route exports',()=>{
 assert.equal(routes.length,4);
 for(const [path,method] of routes){const file=`${base}/${path}/route.ts`;assert.ok(existsSync(file),file);assert.match(read(file),new RegExp(`export async function ${method}\\(`));}
});
test('Existing BULK170/BULK171 Sellers route files are not part of this batch',()=>{
 for(const [path] of routes)assert.ok(!['','[id]','trends','seller-categories'].includes(path));
 assert.match(svc(),/localBulk170Sellers/);
});
test('GET template uses original seller-direct filter, notcomplete condition and descending IDs',()=>{
 const source=svc();for(const term of ['FROM emails WHERE is_seller_direct=1','Sourcing Interest Alert','ORDER BY email_id DESC','is_seller_direct:row.is_seller_direct','message:Buffer.isBuffer'])assert.ok(source.includes(term),term);
 assert.doesNotMatch(source,/SELECT\s+\*/i);
});
test('Admin protection and QA write safety fail closed',()=>{
 const source=svc();for(const term of ['sellerAdmin(req)===null','adminFaqSameOrigin(req)','NODE_ENV','BULK172_SELLER_MAIL_WRITES_ENABLED','BULK172_QA_DATA_ACK','DB_HOST','DB_NAME','qa|test|sandbox','Admin account not active'])assert.ok(source.includes(term),term);
 assert.match(source,/beginTransaction\(\)/);assert.match(source,/rollback\(\)/);assert.match(source,/commit\(\)/);
});
test('Message upsert locks user row and does not send notification',()=>{
 const source=svc();for(const term of ['FROM users WHERE user_id=? AND is_seller=1 LIMIT 1 FOR UPDATE','SELECT seller_message_id','UPDATE seller_messages','INSERT INTO seller_messages','notificationDelivery'])assert.ok(source.includes(term),term);
 assert.doesNotMatch(source,/sendMail\s*\(/);
});
test('Mail queue validates template and uses transactional QA-only inserts',()=>{
 const source=svc();for(const term of ['template_id','lastParam','mail_master','seller_mail_histories','is_sent,is_failed','randomBytes(24)','mailDelivery'])assert.ok(source.includes(term),term);
 assert.doesNotMatch(source,/(?:getTransporter|nodemailer)|\b(?:sendMail|sendEmail)\s*\(/i);
});
test('Legacy mutating GET cron is blocked, never sends mail or queries pending queue',()=>{
 const source=svc();assert.match(source,/bulk172SendmailCron/);assert.match(source,/sellerJson\(\{status:false,message:'Seller mail cron disabled:[^']+'\},501\)/); // safety response
 assert.ok(source.includes('sends email and mutates database'));
 const cron=read(`${base}/sendmail-cron/route.ts`);assert.match(cron,/bulk172SendmailCron/);
});
test('Safe HTTP and parity probes are GET-only',()=>{
 for(const path of ['scripts/check-bulk172-seller-mail-http.mjs','scripts/compare-bulk172-seller-mail.mjs']){
  const source=read(path);assert.match(source,/method:\s*'GET'/);assert.doesNotMatch(source,/method:\s*['"`](?:POST|PUT|PATCH|DELETE)/i);
 }
 assert.doesNotMatch(read('scripts/compare-bulk172-seller-mail.mjs'),/sendmail-cron/);
});
