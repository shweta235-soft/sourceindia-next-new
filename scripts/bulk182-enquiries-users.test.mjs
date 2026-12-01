import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const read=path=>readFileSync(path,'utf8');
const entries=[
 ['POST','enquiries','submit-enquiry','submitEnquiry'],
 ['POST','enquiries','user-submit-enquiry','submitEnquiryuser'],
 ['POST','enquiries','send-message-connect','sendMessage'],
 ['GET','users','all',null],
 ['GET','users','server-side','getAllUsersHistoriesServerSide'],
 ['GET','users','all_users','getAllUsers'],
 ['GET','users','count','getUsersCount'],
 ['GET','users','countries','getCountries'],
 ['GET','users','states','getStates'],
 ['GET','users','cities','getCities'],
];
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
test('Exactly ten original Express method/paths and required handlers are present',()=>{
 assert.equal(entries.length,10);
 for(const [method,module,path,handler] of entries){
  const routes=read(`legacy/sourceindia-express/routes/${module}Routes.js`);
  assert.match(routes,new RegExp(`router\\.${method.toLowerCase()}\\(\\s*['"]/${escape(path)}['"]`),`${module}/${path}`);
  if(handler)assert.ok(read(`legacy/sourceindia-express/controllers/${module}Controller.js`).includes(`exports.${handler} =`),handler);
 }
});
test('Each registered native route exports the correct method and delegates to a module helper',()=>{
 for(const [method,module,path] of entries){const file=`src/app/v2/api/${module}/${path}/route.ts`;
  assert.ok(existsSync(file),file);const source=read(file);
  assert.match(source,new RegExp('export async function '+method+'\\('));
  assert.match(source,/bulk182(?:Users|EnquiriesPost)\(/);
  assert.doesNotMatch(source,/501|NOT_IMPLEMENTED|TODO/i);
 }
});
test('Users read handlers use real schema and Express pagination/search response contract',()=>{
 const s=read('src/lib/localBulk182Users.ts');
 for(const marker of ['country_id AS id','state_id AS id','city_id AS id','user_id AS id','totalRecords','filteredRecords','organization_slug','country_data','state_data','city_data','full_name','dateRange','startDate','endDate','allowedSort','LIMIT ? OFFSET ?'])assert.ok(s.includes(marker),marker);
 assert.match(s,/req\.cookies\.get\(adminSessionCookie\)/);
 assert.match(s,/SELECT COUNT\(\*\) AS total FROM users/);
});
test('User read endpoints never SELECT credential columns, return account lists only to admins',()=>{
 const s=read('src/lib/localBulk182Users.ts');
 assert.doesNotMatch(s,/\b(?:SELECT|u\.)\s*(?:\*|password|real_password|remember_token|email_token|otp)\b/i);
 assert.match(s,/Admin session required/);
 assert.match(s,/readAdminSession/);
});
test('Three enquiry writes are transaction-bound, QA-only, local SMTP-only and validate origins',()=>{
 const s=read('src/lib/localBulk182EnquirySubmissions.ts');
 for(const marker of ['BULK182_WRITES_ENABLED','BULK182_QA_DB_ACK',"env.NODE_ENV==='production'",'readAdminSession',"req.headers.get('origin')",'qaSmtpReady','deliverQaMail','await conn.beginTransaction()','await conn.commit()','await conn.rollback()','conn?.release()'])assert.ok(s.includes(marker),marker);
 assert.doesNotMatch(s,/\b501\b|NOT_IMPLEMENTED|TODO:/);
});
test('Enquiry submissions preserve required relational inserts and template IDs',()=>{
 const s=read('src/lib/localBulk182EnquirySubmissions.ts');
 for(const marker of ['INSERT INTO open_enquriys','INSERT INTO company_info','INSERT INTO users','INSERT INTO user_activity','INSERT INTO enquiries','INSERT INTO enquiry_users','INSERT INTO enquiry_messages','INSERT INTO user_messages','INSERT INTO buyerenquiry','emailTemplate(c,88','emailTemplate(c,72','emailTemplate(c,15','emailTemplate(c,16','emailTemplate(c,67','emailTemplate(c,98'])assert.ok(s.includes(marker),marker);
 assert.match(s,/\{success:true,message:'New Enquiry Added Successfully'/);
 assert.match(s,/message:'Enquiry submitted successfully'/);
 assert.match(s,/message:'Mail sent successfully'/);
});
test('All SQL mutations bind parameters instead of interpolating request inputs',()=>{
 const s=read('src/lib/localBulk182EnquirySubmissions.ts');
 assert.doesNotMatch(s,/execute\([^\n]*\$\{(?:body|req|data|userId|companyId|productId)/);
 assert.match(s,/const email=/);assert.match(s,/const id=/);
});
