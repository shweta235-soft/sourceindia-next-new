import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const read=p=>readFileSync(join(process.cwd(),p),'utf8');
const sourceProducts=read('legacy/sourceindia-express/routes/productsRoutes.js');
const sourceFaqs=read('legacy/sourceindia-express/routes/faqRoutes.js');
const sourcePC=read('legacy/sourceindia-express/controllers/productsController.js');
const sourceFC=read('legacy/sourceindia-express/controllers/faqController.js');
const product=read('src/lib/localBulk189ProductWrites.ts');
const faq=read('src/lib/localBulk189FaqWrites.ts');
const ops=[
 ['products','POST','/','createProducts','createProduct(req'],
 ['products','PATCH','/:id/status','updateProductsStatus','productStatus(req,'],
 ['products','PATCH','/:id/account_status','updateAccountStatus','productApproval(req,'],
 ['products','PATCH','/:id/delete_status','updateProductsDeleteStatus','productDeleteStatus(req,'],
 ['products','POST','/:id/images','appendProductImages','appendImages(req,'],
 ['products','DELETE','/:id/images/:imageId','removeProductImage','removeImage(req,'],
 ['faqs','POST','/','createFaq','createFaq(req'],
 ['faqs','DELETE','/delete-selected','deleteSelectedFaq','deleteSelectedFaq(req)'],
 ['faqs','PUT','/:id','updateFaq','updateFaq(req'],
 ['faqs','DELETE','/:id','deleteFaq','deleteFaq(req'],
];
const routePath=(module,url)=>'src/app/v2/api/'+module+(url==='/'?'':url.replaceAll(':id','[id]').replaceAll(':imageId','[imageId]'))+'/route.ts';

test('BULK189 exact 10 original Express route registrations and controllers',()=>{
 assert.equal(ops.length,10);
 assert.equal(new Set(ops.map(([g,m,p])=>g+' '+m+' '+p)).size,10);
 for(const [group,method,path,handler] of ops){
  const router=group==='products'?sourceProducts:sourceFaqs;
  const controller=group==='products'?sourcePC:sourceFC;
  const match=`router.${method.toLowerCase()}('${path}', ${group==='products'?'productsController':'faqController'}.${handler})`;
  assert.ok(router.includes(match),match);
  assert.ok(controller.includes('exports.'+handler+' ='),handler);
 }
});

test('BULK189 method wrappers dispatch to native helper and keep all original GET exports',()=>{
 for(const [group,method,path,,dispatch] of ops){
  const file=routePath(group,path);assert.ok(existsSync(file),file);
  const content=read(file);
  assert.ok(content.includes('export '+(content.includes('export async function '+method+'(')?'async ':'')+'function '+method+'('),file+' '+method);
  assert.ok(content.includes(dispatch),file+' dispatch '+dispatch);
  assert.ok(content.includes('localBulk189'),file);
 }
 assert.match(read('src/app/v2/api/products/route.ts'),/export (async )?function GET\(/);
 assert.match(read('src/app/v2/api/faqs/route.ts'),/export (async )?function GET\(/);
 assert.match(read('src/app/v2/api/faqs/[id]/route.ts'),/export (async )?function GET\(/);
 assert.match(read('src/app/v2/api/products/[id]/route.ts'),/export (async )?function GET\(/);
});

test('BULK189 DB primary keys and transactional mutations, no placeholders',()=>{
 for(const k of ['products','product_id','upload_images','upload_image_id','users','company_info','approved_at','file_ids','is_delete'])assert.ok(product.includes(k),k);
 for(const k of ['faqs','faq_id','faqcategories','faqcategory_id','is_delete'])assert.ok(faq.includes(k),k);
 for(const body of [product,faq]){
  assert.match(body,/beginTransaction\(\)/);
  assert.match(body,/commit\(\)/);
  assert.match(body,/rollback\(\)/);
  assert.doesNotMatch(body,/\b501\b|NOT_IMPLEMENTED|TODO|fakeSuccess/);
 }
 assert.match(product,/FOR UPDATE/);
 assert.match(faq,/FOR UPDATE/);
});

test('BULK189 protections: loopback QA DB, explicit opt-in, same-origin and admin gate',()=>{
 for(const body of [product,faq]){
  for(const k of ['BULK189_WRITES_ENABLED','BULK189_QA_DB_ACK','NODE_ENV','DB_HOST','DB_NAME','Same-origin request required','Admin session required'])assert.ok(body.includes(k),k);
  assert.match(body,/readAdminSession/);
 }
 assert.match(product,/qaSmtpReady/);
 assert.match(product,/deliverQaMail/);
 assert.match(product,/emailTemplate/);
});

test('BULK189 no production file mutation or foreign image deletion',()=>{
 for(const k of ['BULK189_QA_UPLOAD_ROOT','isAbsolute','realpath','randomBytes','si189-','FIND_IN_SET','rename','lstat','unlink','cleanupFiles','relative','realpath'])assert.ok(product.includes(k),k);
 assert.match(product,/QA-owned storage/);
 assert.match(product,/shared/);
 assert.doesNotMatch(product,/unlink\(.*upload_images/i);
});

test('BULK189 FAQ soft bulk-delete and hard delete match original split',()=>{
 assert.match(faq,/UPDATE faqs SET is_delete=1/);
 assert.match(faq,/DELETE FROM faqs WHERE faq_id=\?/);
 assert.match(faq,/Faq created/);
 assert.match(faq,/Faq updated/);
});
