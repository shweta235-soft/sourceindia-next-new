/** BULK149: exact original Express inventory, native route contracts and QA safety. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const ts=createRequire(import.meta.url)('typescript');
const read=p=>readFileSync(p,'utf8');
const root='src/app/v2/api/seller_mail_histories/';
const expected=[
 ['route.ts','GET','/'],
 ['server-side/route.ts','GET','/server-side'],
 ['details/[mailCode]/route.ts','GET','/details/:mailCode'],
 ['track-open/[token]/route.ts','GET','/track-open/:token'],
 ['bulk-resend-failed/[mailCode]/route.ts','POST','/bulk-resend-failed/:mailCode'],
 ['[id]/resend/route.ts','POST','/:id/resend'],
 ['delete-selected/route.ts','DELETE','/delete-selected'],
 ['[id]/route.ts','DELETE','/:id'],
 ['[id]/status/route.ts','PATCH','/:id/status'],
 ['[id]/delete_status/route.ts','PATCH','/:id/delete_status'],
];
test('BULK149 all 10 original Express route/method registrations map to native Next handlers',()=>{
 const source=read('legacy/sourceindia-express/routes/sellerMailHistoriesRoutes.js');
 const registrations=[...source.matchAll(/router\.(get|post|delete|patch|put)\(\s*['"]([^'"]+)['"]/g)];
 assert.equal(registrations.length,10);
 for(const [file,method,path] of expected){
  assert.ok(registrations.some(r=>r[1].toUpperCase()===method&&r[2]===path),method+' '+path);
  assert.ok(existsSync(root+file),file);
  assert.ok(read(root+file).includes('export async function '+method+'('),file);
 }
});
test('BULK149 TypeScript syntactic parsing of core and all 10 route files',()=>{
 for(const file of ['src/lib/localBulk149SellerMailHistories.ts',...expected.map(([path])=>root+path)]){
  const ast=ts.createSourceFile(file,read(file),ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
  assert.equal(ast.parseDiagnostics.length,0,file+': '+ast.parseDiagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,' ')).join(';'));
 }
});
test('BULK149 read joins and original grouped summary fields represented',()=>{
 const c=read('src/lib/localBulk149SellerMailHistories.ts');
 for(const part of ['seller_mail_history_id AS id','FROM mail_master mm INNER JOIN seller_mail_histories','company_info','mail_title','mail_type','pending_count','success_count','failed_count','opened_count','not_opened_count','total_mail_histories','mail_type_label','filteredRecords','statusFilter','created_at','updated_at'])assert.ok(c.includes(part),part);
});
test('BULK149 all six mutation methods and pixel tracking require separate isolated QA protections',()=>{
 const c=read('src/lib/localBulk149SellerMailHistories.ts');
 for(const part of ['SOURCEINDIA_SELLER_MAIL_QA_WRITES_ENABLED','SOURCEINDIA_SELLER_MAIL_QA_DB_NAME','SOURCEINDIA_SELLER_MAIL_QA_TOKEN','timingSafeEqual','beginTransaction()','rollback()','SOURCEINDIA_SELLER_MAIL_QA_TRACKING_ENABLED','SOURCEINDIA_SELLER_MAIL_QA_SMTP_HOST','QA-only recipient email required','USER_PASSWORD','deleteSellerMailHistory','deleteSelectedSellerMail','bulkResendFailedSellerMail','resendSellerMail','updateSellerMailFlag'])assert.ok(c.includes(part),part);
 assert.ok(c.includes("env.NODE_ENV!=='production'"));
 assert.ok(c.includes("host)||!Number.isSafeInteger(port)"));
});
test('BULK149 no changes required in original Express route inventory',()=>{
 const original=read('legacy/sourceindia-express/routes/sellerMailHistoriesRoutes.js');
 assert.equal([...original.matchAll(/router\./g)].length,10);
});
