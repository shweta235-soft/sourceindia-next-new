/** BULK240: safe offline source and token-contract checks; no database, SMTP, or HTTP calls. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {issueLocalAuthToken,verifyLocalAuthToken} from '../src/lib/localAuthToken.ts';
const src=(p)=>readFileSync(join(process.cwd(),p),'utf8');
const login=src('src/components/public/LoginPage.tsx');
const comp=src('src/components/public/CompanyEnquiryModal.tsx');
const product=src('src/components/products/ProductEnquiryModal.tsx');
const connect=src('src/components/public/CompanyConnectModal.tsx');
const publicEnq=src('src/components/public/EnquiryPage.tsx');
const writes181=src('src/lib/localBulk181EnquiriesWrites.ts');
const writes182=src('src/lib/localBulk182EnquirySubmissions.ts');
const resetBackend=src('src/lib/localBulk184Users.ts');

test('Forgot-password frontend stores the short-lived token returned by OTP verification',()=>{
 assert.match(login,/resetToken\?:string/);
 assert.match(login,/setResetToken\(r\.resetToken\)/);
 assert.match(login,/if\(!r\.resetToken\)throw Error/);
});
test('Reset POST supplies the token required by the single-use reset backend',()=>{
 assert.match(login,/post\("\/signup\/reset-password",\{email:resetEmail,newPassword,confirmPassword,resetToken\}\)/);
 assert.match(resetBackend,/const b=await readBody\(req\),email=emailAddress\(b\?\.email\),password=b\?\.newPassword,confirm=b\?\.confirmPassword,token=b\?\.resetToken/);
 assert.match(resetBackend,/validChallenge\(u\.otp,email,token\)/);
});
test('Reset token is cleared on new request, email changes, success and dialog close',()=>{
 assert.ok((login.match(/setResetToken\(""\)/g)||[]).length>=4);
 assert.match(login,/onChange=\{e=>\{setResetEmail\(e\.target\.value\);setResetToken\(""\)/);
});
test('Enquiry OTP token uses the same signed native JWT contract as login',()=>{
 assert.match(writes181,/issueLocalAuthToken\(\{id,email,is_seller:Number\(isSeller\)===1\?1:0\},secret\)/);
 assert.match(writes181,/localAuthSecret\(process\.env\.LOCAL_AUTH_JWT_SECRET\)/);
 assert.doesNotMatch(writes181,/JWT_SECRET!/);
});
test('Native JWT issuer and verifier are compatible; mismatched subject is rejected',()=>{
 const secret='some-long-unique-sourceindia-test-auth-key-that-is-safe';
 const token=issueLocalAuthToken({id:123,email:'qa@example.test',is_seller:0},secret,1800000000);
 assert.equal(verifyLocalAuthToken(token,secret,1800000001)?.id,123);
 assert.equal(verifyLocalAuthToken(token,'a-different-long-unique-sourceindia-testing-key',1800000001),null);
 const parts=token.split('.');const broken=parts[0]+'.'+parts[1]+'.'+(parts[2].slice(0,-1)+'A');
 assert.equal(verifyLocalAuthToken(broken,secret,1800000001),null);
});
test('OTP guest enquiry store verifies bearer via current account lookup',()=>{
 assert.match(writes181,/const actor=await ownBearer\(req\)/);
 assert.match(writes181,/actor\.id!==userId/);
 assert.doesNotMatch(writes181,/function verifiedUser\(/);
});
test('Product and Company enquiry UI include current account Authorization for writes',()=>{
 for(const s of [product,comp]){
  assert.match(s,/path==="enquiries\/store"\|\|path==="enquiries\/user-submit-enquiry"/);
  assert.match(s,/window\.localStorage\.getItem\("user_token"\)/);
  assert.match(s,/Authorization:`Bearer \$\{bearer\}`/);
 }
});
test('Company-connect and logged-in open enquiries attach account bearer token',()=>{
 assert.match(connect,/Authorization:`Bearer \$\{bearer\}`/);
 assert.match(publicEnq,/userId\?window\.localStorage\.getItem\("user_token"\):null/);
 assert.match(publicEnq,/Authorization:`Bearer \$\{bearer\}`/);
});
test('Backend binds authenticated product enquiry ID to its Bearer account',()=>{
 assert.match(writes182,/const actingId=action==='user-submit-enquiry'\?id\(data\.userId\)/);
 assert.match(writes182,/if\(!actor\|\|actor\.id!==actingId\)/);
});
test('Backend also binds connect-message and logged-in open enquiry to account',()=>{
 assert.match(writes182,/action==='send-message-connect'\?id\(data\.logged_in_user_id\)/);
 assert.match(writes182,/data\.isAuthenticated===true\?id\(data\.user_id\)/);
 assert.match(writes182,/const needsAuth=action!=='submit-enquiry'\|\|data\.isAuthenticated===true/);
});
test('Server read of accounts validates live status and deletion',()=>{
 const auth=src('src/lib/localBulk183UsersCore.ts');
 assert.match(auth,/AND status=1 AND is_delete=0 LIMIT 1/);
 assert.match(auth,/verifyLocalAuthToken\(/);
});
test('Product submission validates seller company matches actual product owner',()=>{
 for(const s of [writes181,writes182])assert.match(s,/Number\(product\.company_id\)!==companyId/);
});
test('All enquiry writes remain blocked outside isolated QA database; CSRF/origin checks retained',()=>{
 for(const [s,gate,ack] of [[writes181,'BULK181_WRITES_ENABLED','BULK181_QA_DB_ACK'],[writes182,'BULK182_WRITES_ENABLED','BULK182_QA_DB_ACK']]){
  assert.ok(s.includes(gate)); assert.ok(s.includes(ack));
  assert.match(s,/NODE_ENV==='production'/);
  assert.match(s,/req\.headers\.get\('origin'\)/);
  assert.match(s,/qaSmtpReady/);
 }
});
test('Post-commit notification failure is not falsely returned as a failed submission',()=>{
 assert.match(writes182,/Enquiry saved, but QA notification delivery failed/);
 assert.doesNotMatch(writes182,/QA mail delivery failed after database commit/);
});
