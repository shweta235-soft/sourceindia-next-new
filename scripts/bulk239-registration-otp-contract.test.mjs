// BULK239: React registration OTP response identifier must round-trip to Next API. Read-only source contracts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const read=(p)=>readFileSync(join(process.cwd(),p),'utf8');
const ui=read('src/components/public/RegistrationPage.tsx');
const server=read('src/lib/localBulk183UsersCore.ts');
test('send-otp stores backend verification id before allowing verify',()=>{
 assert.match(ui,/user_id\?:number\|string/);
 assert.match(ui,/const otpId=Number\(r\.user_id\)/);
 assert.match(ui,/setOtpUserId\(otpId\)/);
 assert.match(ui,/Number\.isSafeInteger\(otpId\)/);
});
test('verify-otp round-trips user_id exactly as backend requires',()=>{
 assert.match(ui,/post\("\/signup\/verify-otp",\{email:form\.email,otp,user_id:otpUserId\}\)/);
 assert.match(server,/id\(b\?\.user_id\)/);
 assert.match(server,/Number\(found\.id\)!==uid/);
});
test('changing email invalidates OTP and identifier',()=>{
 assert.match(ui,/if\(name==="email"\)\{setVerified\(false\);setOtpSent\(false\);setOtpUserId\(null\);setOtp\(""\)\}/);
});
test('same-origin API routes and QA write protections stay in place',()=>{
 assert.match(server,/process\.env\.NODE_ENV==='production'/);
 for(const p of ['send-otp','verify-otp']){
  const route=read(`src/app/v2/api/signup/${p}/route.ts`);
  assert.ok(route.includes(`bulk183UsersPost(req,'${p}')`));
 }
 assert.ok(!ui.includes('http://127.0.0.1:5000'));
});
