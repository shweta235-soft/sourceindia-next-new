import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read=(name)=>readFileSync(name,'utf8');
const ui=read('src/components/admin/AdminProductForm.tsx');
const gate=read('src/app/admin/product-write/route.ts');
const store=read('src/lib/localBulk189ProductWrites.ts');
const media=read('src/app/upload/products/[filename]/route.ts');
const asset=read('src/lib/asset.ts');

test('Admin Product form submits through cookie-scoped Admin route',()=>{
 assert.match(ui,/onSubmit=\{\(event\) => void submit\(event\)\}/);
 assert.match(ui,/fetch\("\/admin\/product-write"/);
 assert.match(ui,/fetch\(`\/admin\/product-write\?id=/);
 assert.doesNotMatch(ui,/<button type="submit"[^>]*\sdisabled>/);
});
test('Product create requires image and validates allowed files',()=>{
 assert.match(ui,/!id && !files\.length/);
 assert.match(ui,/image\/jpeg/);assert.match(ui,/image\/png/);assert.match(ui,/image\/webp/);
 assert.match(ui,/body\.append\("files", file\)/);
});
test('Write bridge preserves Admin authentication, production flag and same origin',()=>{
 for(const fragment of ['readAdminSession','productionWritesEnabled','sec-fetch-site','Active Admin role required','createProduct(req)','update(req,id)','appendImages(req,id)'])assert.ok(gate.includes(fragment),fragment);
});
test('Storage root uses configured production location but QA remains isolated',()=>{
 assert.match(store,/productionWritesEnabled\(\)\?process\.env\.SOURCEINDIA_UPLOAD_ROOT:process\.env\.BULK189_QA_UPLOAD_ROOT/);
 assert.match(store,/if\(!productionWritesEnabled\(\)\&\&!root\.split/);
 assert.match(store,/if\(!all\.length\)return \[\]/);
});
test('Generated product images are served only with filename allowlist and DB reference',()=>{
 assert.match(media,/si189-\[0-9a-f\]\{32\}/);
 assert.match(media,/INNER JOIN products p/);
 assert.match(media,/WHERE ui\.file=\? AND p\.is_delete=0/);
 assert.match(media,/filePath\.startsWith\(rootReal\+sep\)/);
 assert.match(media,/isFile\(\)/);
});
test('New native image paths use local Next.js route, legacy URLs unchanged',()=>{
 assert.match(asset,/upload\\\/products\\\/si189/);
 assert.match(asset,/return `\/\$\{path\}`/);
 assert.match(asset,/NEXT_PUBLIC_ASSET_BASE_URL/);
});
