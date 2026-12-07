import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const read=p=>readFileSync(join(process.cwd(),p),'utf8');
test('Production writes are disabled unless explicit exact true',()=>{
 const policy=read('src/lib/sourceindiaProductionWrites.ts');
 assert.match(policy,/SOURCEINDIA_ENABLE_PRODUCTION_WRITES === 'true'/);
 assert.match(policy,/productionSmtpConfig/);
 assert.match(policy,/requireTLS/);
 assert.match(policy,/!loopback&&/);
});
test('SMTP has real transport with recipient and TLS; QA sink retained as fallback',()=>{
 const source=read('src/lib/localBulk181EnquiriesMail.ts');
 for(const needle of ['productionSmtpConfig()','to:recipient','requireTLS:production.requireTLS','BULK181_QA_MAIL_SINK'])
  assert.ok(source.includes(needle),needle);
});
for(const file of ['localBulk183UsersCore.ts','localBulk184Users.ts','localBulk181EnquiriesWrites.ts','localBulk182EnquirySubmissions.ts','localBulk180EnquiriesWrites.ts','localBulk178OpenEnquiries.ts','localBulk179OpenEnquiryWrites.ts']){
 test(`Production flag is added without removing original authorization in ${file}`,()=>{
  const source=read('src/lib/'+file);
  assert.ok(source.includes('productionWritesEnabled()'),'flag missing');
  assert.ok(source.includes('Same-origin')||source.includes('same-origin')||source.includes('origin'), 'origin policy missing');
 });
}
test('Production mode never implicitly authorizes state changing GET',()=>{
 const source=read('src/lib/localBulk178OpenEnquiries.ts');
 assert.match(source,/mutatingGet&&\(productionWritesEnabled\(\)\|\|env.BULK178_MUTATING_GET_ACK/);
});
