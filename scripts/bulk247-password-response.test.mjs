import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveNativePasswordResponse} from '../src/lib/accountPasswordResponse.ts';
import {validatePasswordChange} from '../src/lib/accountPassword.ts';
const fields=(pass)=>({oldPassword:'old-password',newPassword:pass,confirmPassword:pass});
test('frontend requires at least 8 characters, consistent with native service',()=>{
 assert.match(validatePasswordChange(fields('1234567')),/at least 8/);
 assert.equal(validatePasswordChange(fields('12345678')),'');
 assert.match(validatePasswordChange(fields('x'.repeat(1025))),/1024/);
});
test('confirmed native success becomes 200, including legacy message-only success',()=>{
 assert.deepEqual(resolveNativePasswordResponse(200,{message:'Password changed successfully.'}),{status:200,message:'Password changed successfully.'});
 assert.equal(resolveNativePasswordResponse(200,{success:true}).status,200);
});
test('a failure result never becomes success just because HTTP status is 200',()=>{
 assert.equal(resolveNativePasswordResponse(200,{success:false,message:'Password changed successfully.'}).status,502);
 assert.equal(resolveNativePasswordResponse(200,null).status,502);
});
test('native input validation remains a 400, never becomes 502',()=>{
 assert.deepEqual(resolveNativePasswordResponse(400,{message:'New password must be 8–1024 characters.'}),{status:400,message:'New password must be 8–1024 characters.'});
 assert.equal(resolveNativePasswordResponse(400,{message:'Invalid supplied data'}).status,400);
});
test('incorrect old password maps to actionable 422',()=>{
 assert.deepEqual(resolveNativePasswordResponse(401,{message:'Old password is incorrect.'}),{status:422,message:'Old password is incorrect.'});
});
test('permission, session, rate-limit, and unavailable errors are distinguishable',()=>{
 for(const status of [401,403,404,429,503]) assert.equal(resolveNativePasswordResponse(status,{message:'anything'}).status,status);
});
test('upstream server errors retain uncertainty and do not claim the write succeeded',()=>{
 assert.equal(resolveNativePasswordResponse(500,{message:'Server error'}).status,500);
 assert.match(resolveNativePasswordResponse(500,null).message,/signing in/);
});
test('native service checks the affected row and uses a bound update before commit',()=>{
 const code=readFileSync('src/lib/localBulk183UsersCore.ts','utf8');
 assert.match(code,/const changed=await sqlWrite\(conn,'UPDATE users SET password=\?,real_password=\?,updated_at=NOW\(\) WHERE user_id=\?'/);
 assert.match(code,/changed\.affectedRows!==1/);
});
test('account proxy preserves original authorization, request signal and direct dispatch',()=>{
 const code=readFileSync('src/app/api/account/change-password/route.ts','utf8');
 assert.match(code,/nativeAccountRequest\(request, "signup\/change-password"/);
 assert.match(code,/Authorization: authorization/);
 assert.match(code,/resolveNativePasswordResponse\(upstream.status,result\)/);
});
test('password errors cannot leak password or hash data',()=>{
 const result=resolveNativePasswordResponse(400,{message:'private password data: abc123'});
 assert.equal(result.status,400);
 assert.doesNotMatch(result.message,/abc123/);
});
