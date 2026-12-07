import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const backend=readFileSync('src/lib/localBulk183UsersProfile.ts','utf8');
const frontend=readFileSync('src/components/account/AccountEdit.tsx','utf8');
const route=readFileSync('src/app/v2/api/signup/profile-designations/route.ts','utf8');
const admin=readFileSync('src/lib/localBulk170Sellers.ts','utf8');
test('profile without file upload does not require upload storage',()=>{
 const fn=backend.match(/export async function qaFiles\(form:FormData\):Promise<PreparedUpload\[]>\{([\s\S]*?)\n\}/);
 assert.ok(fn); const body=fn[1];
 assert.match(body,/if\(!\(file instanceof File\)\|\|\(file\.size===0&&!file\.name\)\)continue/);
 assert.match(body,/if\s*\(!root\)throw Error\('File upload storage is not configured/);
 assert.ok(body.indexOf('if(!root)throw Error')>body.indexOf('if(!(file instanceof File)'),'storage check only after actual file');
});
test('invalid real files still rejected by size, extension and magic bytes',()=>{
 assert.match(backend,/if\(file\.size===0\|\|file\.size>spec\.size\)/);
 assert.match(backend,/!spec\.extensions\.includes\(ext\)/);
 assert.match(backend,/!safeMagic\(ext,bytes\)/);
});
test('no automatic unconfigured upload root is used',()=>{
 assert.match(backend,/process\.env\.SOURCEINDIA_UPLOAD_ROOT/);
 assert.match(backend,/root\.startsWith\(project\+sep\)/);
});
test('profile options fetch sends bearer token only for authenticated lookup',()=>{
 assert.match(frontend,/useOptions\(profile\s*\?\s*['"]signup\/profile-designations['"]/);
 assert.match(frontend,/Authorization:\s*\x60Bearer \x24\{token\}\x60/);
 assert.match(frontend,/apiFetch<unknown\[]>\(path,\s*options\)/);
});
test('own-designations route authenticates bearer before querying and returns minimal fields',()=>{
 assert.match(route,/await ownBearer\(req\)/);
 assert.match(route,/if\(!actor\)return reply\(/);
 assert.match(route,/SELECT designation_id AS id,name FROM designations WHERE status=\?/);
 assert.match(route,/Vary.*Authorization/);
 assert.doesNotMatch(route,/SELECT \*|INSERT INTO|DELETE FROM|UPDATE designations/);
});
test('admin-only seller lookup remains admin-only',()=>{
 assert.match(admin,/if\(sellerAdmin\(req\)===null\)return sellerError\(401/);
 assert.doesNotMatch(frontend,/sellers\/designations\?status=1/);
});
