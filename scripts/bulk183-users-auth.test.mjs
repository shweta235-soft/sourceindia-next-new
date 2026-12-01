import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const base=process.cwd();
const load=p=>readFileSync(join(base,p),'utf8');
const routes=load('legacy/sourceindia-express/routes/usersRoutes.js');
const source=load('legacy/sourceindia-express/controllers/usersController.js');
const core=load('src/lib/localBulk183UsersCore.ts');
const profile=load('src/lib/localBulk183UsersProfile.ts');
const ops=[
 ['POST','send-otp','sendOtp'],['POST','verify-otp','verifyOtp'],['POST','login','login'],
 ['POST','send-login-otp','sendLoginotp'],['POST','verify-login-otp','verifyLoginotp'],
 ['POST','register','register'],['POST','change-password','changePassword'],
 ['POST','impersonate-login','impersonateLogin'],['GET','profile','getProfile'],
 ['POST','update-profile','updateProfile']
];
test('exactly ten Users route methods mapped to original Express signatures',()=>{
 assert.equal(ops.length,10);
 for(const [method,name,handler] of ops){
  assert.match(routes,new RegExp(`router\\.${method.toLowerCase()}\\(\\s*['"]/${name}['"]`));
  assert.match(source,new RegExp(`exports\\.${handler}\\s*=`));
  const file=`src/app/v2/api/users/${name}/route.ts`;
  assert.ok(existsSync(join(base,file)),file);
  assert.match(load(file),new RegExp(`export async function ${method}\\(`));
 }
});
test('all new POST routes dispatch to native source, not the legacy bridge',()=>{
 for(const [method,name] of ops){const code=load(`src/app/v2/api/users/${name}/route.ts`);
  assert.doesNotMatch(code,/legacyExpressBridgeRequest|501|TODO|NOT_IMPLEMENTED/);
  assert.match(code,/bulk183UsersPost|bulk183Profile(?:Get|Post)/);
 }
});
test('signup/login OTP signed, expiring, single-use and transactional',()=>{
 for(const token of ['createHmac','timingSafeEqual','randomInt','getConnection','beginTransaction','rollback','commit','affectedRows','email_verifies','is_verify=2','otp=NULL','FOR UPDATE','makeOtp','verifyOtp'])assert.ok(core.includes(token),token);
 assert.match(core,/expires<Math\.floor\(Date\.now\(\)\/1000\)/);
 assert.doesNotMatch(core,/Math\.random\(\)/);
});
test('password login uses bcrypt, verified local JWT secret, and hides plaintext credentials',()=>{
 for(const token of ['bcrypt.compare','bcrypt.hash','issueLocalAuthToken','verifyLocalAuthToken','localAuthSecret','rateCheck','validLocalAccount'])assert.ok(core.includes(token),token);
 assert.doesNotMatch(core,/your_jwt_secret_key|your_secret_key|console\.log\([^)]*(?:password|hash|otp)/i);
 assert.match(core,/real_password:''/);
});
test('all account mutations are QA-isolated, origin-checked and SMTP sink mail restricted',()=>{
 for(const token of ['BULK183_WRITES_ENABLED','BULK183_QA_DB_ACK','localhost','127.0.0.1','same-origin','NODE_ENV','qaSmtpReady','deliverQaMail'])assert.ok(core.toLowerCase().includes(token.toLowerCase()),token);
 assert.match(core,/adminSessionCookie/);
 assert.match(core,/BULK183_IMPERSONATION_ENABLED/);
 assert.match(profile,/qaGate\(req,\{smtp:true\}\)/);
});
test('profile GET whitelists columns and never returns raw credential fields',()=>{
 assert.match(profile,/SELECT_USER/);assert.match(profile,/company_info/);
 assert.match(profile,/sellerCategoryIds/);assert.match(profile,/sellerSubCategoryIds/);
 assert.doesNotMatch(profile,/SELECT\s+\*/i);
 const allowed=profile.match(/const SELECT_USER=`([\s\S]*?)`;/)?.[1]??'';
 for(const f of ['password','real_password','otp','remember_token','email_token'])assert.doesNotMatch(allowed,new RegExp(`\\b${f}\\b`));
});
test('profile multipart uploads use byte signatures, file size limits and isolated QA directory',()=>{
 for(const token of ['BULK183_QA_UPLOAD_ROOT','safeMagic','writeQaFiles','mode:0o600','flag:\'wx\'','unlink','company_sample_ppt_file','seller_categories','upload_images'])assert.ok(profile.includes(token),token);
 assert.match(profile,/return reply\(\{message:'Profile updated successfully'/);
});
test('registration updates company + member plan in a transaction and consumes verified OTP',()=>{
 for(const token of ['INSERT INTO company_info','INSERT INTO users','INSERT INTO membership_details','emailTemplate(conn,6','emailTemplate(conn,58','is_verify=2','Registration successful'])assert.ok(core.includes(token),token);
 assert.doesNotMatch(core,/res\.status|501|TODO/);
});
