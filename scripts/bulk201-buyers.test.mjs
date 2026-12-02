import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const r=p=>readFileSync(p,'utf8');
const writes=r('src/lib/localBulk169BuyersWrites.ts');
const reads=r('src/lib/localBulk168Buyers.ts');
test('BULK201 QA image replacements wired to buyer update without global write enable',()=>{
 assert.match(writes,/async function bulk201ReplaceImages/);
 assert.match(writes,/await bulk201ReplaceImages\(conn,buyerId/);
 assert.doesNotMatch(writes,/Buyer image replacement is not supported safely\./);
 assert.match(writes,/if\(!envQA\(\)\)return fail\(403/);
 assert.match(writes,/adminFaqSameOrigin\(req\)/);
});
test('file validation and isolated path defenses retained',()=>{
 for(const token of ['validImage(incoming)','qaStorageRoot()','await fs.realpath(storage)','await fs.realpath(directory)','fs.writeFile(target','flag:\'wx\'','fs.unlink(path)','if(!committed)'])assert.ok(writes.includes(token),token);
 assert.match(writes,/MAX_THIS_SHOULD_NOT_EXIST|const maxImage=3\*1024\*1024/);
});
test('QA image rows inserted and reassigned only inside transaction',()=>{
 assert.match(writes,/INSERT INTO upload_images \(uuid,file,created_at,updated_at\)/);
 assert.match(writes,/UPDATE company_info SET company_logo/);
 assert.match(writes,/await conn.beginTransaction\(\)/);
 assert.match(writes,/await conn.commit\(\)/);
 assert.doesNotMatch(writes,/unlinkSync\(|DELETE FROM upload_images/);
});
test('original six buyer method wrappers are present without changing existing endpoints',()=>{
 const routes=[['src/app/v2/api/buyers/route.ts','GET','POST'],['src/app/v2/api/buyers/[id]/route.ts','GET','PUT','DELETE'],['src/app/v2/api/buyers/[id]/delete_status/route.ts','PATCH']];
 for(const [path,...methods] of routes){assert.ok(existsSync(path),path);const s=r(path);for(const method of methods)assert.match(s,new RegExp('export\\s+async\\s+function\\s+'+method+'\\b'),path+' '+method);}
});
test('GET lists retain admin guard and sensitive-field redaction',()=>{
 assert.match(reads,/admin\(req\)===null/);
 assert.match(reads,/Never expose them/);
 assert.doesNotMatch(reads,/SELECT \*/i);
});
test('BULK201 scripts never issue writes in verification mode',()=>{
 const smoke=r('scripts/check-bulk201-buyers-http.mjs'),compare=r('scripts/compare-bulk201-buyers-readonly.mjs');
 assert.match(smoke,/method:'GET'/);assert.doesNotMatch(smoke,/method:\s*['"](?:POST|PUT|PATCH|DELETE)/);
 assert.match(compare,/method:'GET'/);assert.doesNotMatch(compare,/method:\s*['"](?:POST|PUT|PATCH|DELETE)/);
});
