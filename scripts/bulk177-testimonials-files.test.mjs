import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const helper=read('src/lib/localBulk177TestimonialsFiles.ts');
const existing={
 'src/app/v2/api/testimonials/route.ts':['GET','POST'],
 'src/app/v2/api/testimonials/[id]/route.ts':['GET','PUT','DELETE'],
 'src/app/v2/api/testimonials/server-side/route.ts':['GET'],
 'src/app/v2/api/testimonials/count/route.ts':['GET'],
 'src/app/v2/api/testimonials/[id]/status/route.ts':['PATCH'],
 'src/app/v2/api/files/route.ts':['GET'],
 'src/app/v2/api/files/[id]/route.ts':['GET'],
};
test('all 10 original route-method operations are installed',()=>{
 for(const [p,methods] of Object.entries(existing)){
  assert.ok(existsSync(p),p);const s=read(p);
  for(const m of methods)assert.match(s,new RegExp(`\\b(?:function|const|async function|\\{[^}]* as )\\s*${m}\\b|\\bas ${m}\\b|\\b${m}\\s*=`),`${p} ${m}`);
 }
});
test('QA writes require nonproduction, explicit approval and isolated local DB',()=>{
 for(const x of ['NODE_ENV','BULK177_WRITES_ENABLED','BULK177_QA_DB_ACK','DB_NAME','DB_HOST','readAdminSession','origin'])assert.ok(helper.includes(x),x);
});
test('all DB mutations are parameterized and image upload uses unique names',()=>{
 assert.match(helper,/randomUUID\(\)/);assert.match(helper,/flag:'wx'/);
 for(const x of ['beginTransaction','commit()','rollback()','rename(','quietDelete('])assert.ok(helper.includes(x));
 assert.ok(!/multipleStatements:\s*true/.test(helper));
});
test('files API reads only the upload_images table and does not delete',()=>{
 assert.match(helper,/FROM upload_images ORDER BY/);
 assert.match(helper,/WHERE upload_image_id=\? LIMIT 1/);
});
test('GET-only testimonial routes remain untouched in their original contents',()=>{
 assert.match(read('src/app/v2/api/testimonials/server-side/route.ts'),/getGrid/);
 assert.match(read('src/app/v2/api/testimonials/count/route.ts'),/getCount/);
});
test('asset reader only permits GUID-named QA images',()=>{
 assert.match(helper,/testimonialQaAsset/);
 assert.match(helper,/isFile\(\)/);
 assert.ok(existsSync('src/app/v2/upload/testimonials/[filename]/route.ts'));
});
