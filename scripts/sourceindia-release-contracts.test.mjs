import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join, relative} from 'node:path';

const root=process.cwd();
const read=(p)=>readFileSync(join(root,p),'utf8');
const registration=read('src/components/public/RegistrationPage.tsx');
const otpServer=read('src/lib/localBulk183UsersCore.ts');
const required=JSON.parse(read('scripts/sourceindia-schema-required-columns.json'));

const tsFiles=(folder)=>readdirSync(join(root,folder),{withFileTypes:true}).flatMap(entry=>{
 const rel=join(folder,entry.name);
 return entry.isDirectory()?tsFiles(rel):/\.tsx?$/.test(entry.name)?[rel]:[];
});

test('Registration OTP ID is tracked, validated, and sent in verify-otp body',()=>{
 assert.match(registration,/user_id\?:number\|string/);
 assert.match(registration,/setOtpUserId\(otpId\)/);
 assert.match(registration,/Number\.isSafeInteger\(otpId\)/);
 assert.match(registration,/post\("\/signup\/verify-otp",\{email:form\.email,otp,user_id:otpUserId\}\)/);
 assert.match(otpServer,/id\(b\?\.user_id\)/);
});

test('Changing registration email clears pending OTP and user ID',()=>{
 assert.match(registration,/if\(name==="email"\)\{setVerified\(false\);setOtpSent\(false\);setOtpUserId\(null\);setOtp\(""\)\}/);
});

test('PIN lookup validates six digits and autofills hierarchical locations',()=>{
 assert.match(registration,/const handlePinBlur/);
 assert.match(registration,/\/location\/pincode\/\$\{pin\}/);
 assert.match(registration,/\/signup\/countries\?name=/);
 assert.match(registration,/\/signup\/states\?country_id=/);
 assert.match(registration,/\/signup\/cities\?state_id=/);
 assert.match(registration,/country:countryId,state:stateId,city:String\(city\.id\)/);
 assert.match(registration,/field\("pinCode","Pin Code",true,"text","col-md-3",handlePinBlur\)/);
});

test('All static INSERT statements supply non-null, no-default schema columns',()=>{
 const missing=[];let scanned=0;
 for(const path of tsFiles('src/lib')){
  const content=read(path);
  const pat=/\bINSERT\s+(?:IGNORE\s+)?INTO\s+`?([a-zA-Z_][a-zA-Z0-9_]*)`?\s*\(([^)]*)\)\s*VALUES/gi;
  for(const m of content.matchAll(pat)){
   if(m[2].includes('${'))continue;
   const table=m[1].toLowerCase();if(!Object.hasOwn(required,table))continue;
   scanned++;
   const listed=new Set(m[2].split(',').map(x=>x.trim().replace(/^`|`$/g,'').toLowerCase()));
   const absent=required[table].filter(x=>!listed.has(x));
   if(absent.length)missing.push(`${path}: ${table}.${absent.join(',')}`);
  }
 }
 assert.ok(scanned>=100,`Expected at least 100 static inserts; found ${scanned}`);
 assert.deepEqual(missing,[],missing.join('\n'));
});

test('SQL write columns and VALUES element counts match on corrected source',()=>{
 const problems=[];
 for(const path of [
  'src/lib/localBulk150SubAdmin.ts','src/lib/localBulk180EnquiriesWrites.ts',
  'src/lib/localBulk181EnquiriesWrites.ts','src/lib/localBulk182EnquirySubmissions.ts',
  'src/lib/localBulk178OpenEnquiries.ts']){
  const content=read(path),pat=/\bINSERT\s+INTO\s+([a-z_]+)\s*\(([^)]*)\)\s*VALUES\s*\(/gi;
  for(const m of content.matchAll(pat)){
   if(!['admins','users','enquiry_users','user_messages'].includes(m[1]))continue;
   const start=m.index+m[0].length;let depth=1,index=start,value='';
   while(index<content.length&&depth){
    const c=content[index++];if(c==='(')depth++;else if(c===')')depth--;
    if(depth)value+=c;
   }
   const fieldCount=m[2].split(',').length;
   const valCount=value.split(',').length;
   if(fieldCount!==valCount)problems.push(`${path} ${m[1]} columns=${fieldCount} values=${valCount}`);
  }
 }
 assert.deepEqual(problems,[],problems.join('\n'));
});

test('Password text is not persisted in repaired QA guest-user inserts',()=>{
 for(const path of ['src/lib/localBulk181EnquiriesWrites.ts','src/lib/localBulk182EnquirySubmissions.ts','src/lib/localBulk178OpenEnquiries.ts']){
  const s=read(path);
  assert.doesNotMatch(s,/\[companyId,email,otp\.stored,hashed,password\]/);
  assert.doesNotMatch(s,/\[company\.insertId,guestName,guestEmail,stringValue\(body\.phone,30\),guestCompany,hashed,password\]/);
  assert.doesNotMatch(s,/\[name,companyId,email,company,hashed,password\]/);
 }
});

test('QA safety gates are untouched for registration, enquiry and catalog writes',()=>{
 for(const path of ['src/lib/localBulk183UsersCore.ts','src/lib/localBulk181EnquiriesWrites.ts','src/lib/localBulk182EnquirySubmissions.ts','src/lib/localBulk150SubAdmin.ts']){
  const s=read(path);assert.match(s,/process\.env\.NODE_ENV|NODE_ENV==='production'|NODE_ENV!=='production'/);
 }
});


test('Keyword writes never use nonexistent product_keywords.slug schema column',()=>{
 const files=['src/lib/localBulk162ItemSubcategoryWrites.ts','src/lib/localBulk163Keywords.ts'];
 for(const path of files){
  const s=read(path);
  assert.doesNotMatch(s,/UPDATE product_keywords SET[^\'`]*\bslug\s*=/);
  assert.doesNotMatch(s,/INSERT INTO product_keywords \([^)]*\bslug\b/);
 }
 assert.ok(!Object.hasOwn(required,'product_keywords')||!required.product_keywords.includes('slug'));
});
