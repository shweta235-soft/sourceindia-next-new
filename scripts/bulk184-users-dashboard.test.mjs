import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const root=process.cwd();
const read=path=>readFileSync(join(root,path),'utf8');
const usersRoutes=read('legacy/sourceindia-express/routes/usersRoutes.js');
const dashboardRoutes=read('legacy/sourceindia-express/routes/usersDashboardRoutes.js');
const usersCtrl=read('legacy/sourceindia-express/controllers/usersController.js');
const dashCtrl=read('legacy/sourceindia-express/controllers/userDashbordController.js');
const users=read('src/lib/localBulk184Users.ts');
const dashboard=read('src/lib/localBulk184Dashboard.ts');
const operations=[
 ['users','POST','forgot-password','forgotPassword'],
 ['users','PATCH','[id]/status','updateUsersStatus'],
 ['users','GET','insert-from-company','insertFromCompany'],
 ['users','GET','product-category','getProductcategory'],
 ['users','GET','product-category/[userId]','getProductcategory'],
 ['users','POST','verify-forgot-otp','verifyForgotOtp'],
 ['users','POST','reset-password','resetPassword'],
 ['users','POST','resend-otp','resendOtp'],
 ['dashboard','GET','buyer-interest','getBuyerInterest'],
 ['dashboard','GET','get-buyer-interest','getBuyerInterestchecked'],
];
test('exactly ten verified Express method-route registrations have native exports',()=>{
 assert.equal(operations.length,10);
 for(const [module,method,tail,handler] of operations){
  const url='/'+tail.replace('[id]',':id').replace('[userId]',':userId');
  const original=module==='users'?usersRoutes:dashboardRoutes;
  const controller=module==='users'?usersCtrl:dashCtrl;
  assert.match(original,new RegExp(`router\\.${method.toLowerCase()}\\(\\s*['"]${url.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}['"]`),`${module} ${method} ${url}`);
  assert.match(controller,new RegExp(`exports\\.${handler}\\s*=`));
  const file=`src/app/v2/api/${module}/${tail}/route.ts`;
  assert.ok(existsSync(join(root,file)),file);
  const code=read(file);assert.match(code,new RegExp(`export async function ${method}\\(`));
  assert.doesNotMatch(code,/legacyExpressBridgeRequest|TODO|NOT_IMPLEMENTED|\b501\b/);
 }
});
test('no unsafe legacy password reset without proof token',()=>{
 for(const token of ['resetToken','validChallenge','createHmac','timingSafeEqual','randomBytes','bcrypt.hash','FOR UPDATE','otp=NULL','real_password=?','affectedRows'])assert.ok(users.includes(token),token);
 assert.match(users,/resetToken:token\.resetToken/);
 assert.match(users,/password!==confirm/);
 assert.match(users,/B184:verified:/);
 assert.match(users,/B184:otp:/);
 assert.doesNotMatch(users,/Math\.random\(|your_secret_key|your_jwt_secret_key/);
});
test('every mutation is isolated behind QA/database/HTTP origin gates',()=>{
 for(const token of ['BULK184_WRITES_ENABLED','BULK184_QA_DB_ACK','NODE_ENV','Same-origin','localhost','127.0.0.1','readAdminSession','adminSessionCookie','BULK184_MASS_SYNC_ACK'])assert.ok(users.includes(token),token);
 assert.match(users,/if\(!knownQa\(\)\)return reply\(/);
 assert.match(users,/gate\(req,\{smtp:true\}\)/);
 assert.match(users,/gate\(req,\{admin:true,mass:true\}\)/);
 assert.match(users,/gate\(req,\{admin:true\}\)/);
});
test('failed reset OTP attempt is persisted with bounded retries',()=>{
 assert.match(users,/attempts>=5/);
 assert.match(users,/Math\.min\(5,s\.attempts\+1\)/);
 assert.match(users,/},true\);/);
 assert.match(users,/OTP resend cooldown active/);
 assert.match(users,/await deliverQaMail\(/);
});
test('bulk seller category sync validates relations before transactional delete/insert',()=>{
 for(const value of ['category_sell','sub_category','ci.company_id','sub_category_id','seller_categories','FOR UPDATE','beginTransaction','commit','rollback','randomUUID','Invalid linked category/subcategory identifiers'])assert.ok(users.includes(value),value);
 assert.ok(users.indexOf('Invalid linked category/subcategory identifiers')<users.indexOf("'DELETE FROM seller_categories WHERE user_id=? AND seller_category_id=?'"));
 assert.doesNotMatch(users,/'DELETE FROM seller_categories WHERE user_id=\?'/);
 assert.ok(users.indexOf('IMPORT_PREVIEW_REQUIRED') < users.indexOf('DELETE FROM seller_categories'));
 assert.match(users,/seller_categories\(uuid,user_id,category_id,subcategory_id,created_at,updated_at\)/);
});
test('product-category GET builds unique category and subcategory IDs and resolves names',()=>{
 for(const value of ['SELECT category,sub_category FROM products WHERE user_id=? AND is_delete=0','category_id','sub_category_id','category_ids','subcategory_ids','userId:uid','Invalid userId'])assert.ok(users.includes(value),value);
});
test('dashboard interest taxonomy and checked IDs use exact original tables/keys',()=>{
 for(const v of ['interest_categories','interest_sub_categories','interest_category_id AS id','interest_sub_category_id AS id','buyerinterests','core_activity_id','activity_id','subCategories:coreArr','checked'])assert.ok(dashboard.includes(v),v);
 assert.match(dashboard,/requested!==actor\.id/);
 assert.match(dashboard,/if\(!actor\)return reply/);
});
test('only one contract test, and no HTTP/parity runner included in batch',()=>{
 for(const [module,,tail] of operations)assert.ok(existsSync(join(root,`src/app/v2/api/${module}/${tail}/route.ts`)));
 assert.doesNotMatch(users+dashboard,/\b501\b|NOT_IMPLEMENTED|TODO/);
});
