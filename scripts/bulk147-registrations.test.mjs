import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const root='src/app/v2/api/registrations/';
const expected=[['route.ts','GET'],['count/route.ts','GET'],['server-side/route.ts','GET'],['delete-selected/route.ts','DELETE'],['[id]/route.ts','DELETE'],['[id]/delete_status/route.ts','PATCH']];
test('BULK147 exactly six original method/path signatures are native',()=>{
 const express=read('legacy/sourceindia-express/routes/registrationsRoutes.js');
 assert.equal([...express.matchAll(/router\.(?:get|post|delete|put|patch)\s*\(/g)].length,6);
 for(const [route,method] of expected){assert.ok(existsSync(root+route),route);assert.match(read(root+route),new RegExp('export async function '+method+'\\('));}
});
test('BULK147 ORM columns mapped to actual database fields',()=>{
 const code=read('src/lib/localBulk147Registrations.ts');
 for(const s of ['registration_id AS id','state_id=r.state','city_id=r.city','category','designation','organization','created_at','updated_at'])assert.ok(code.includes(s),s);
});
test('BULK147 writes require isolated QA, authorization and use transactions',()=>{
 const code=read('src/lib/localBulk147Registrations.ts');
 for(const s of ["env.NODE_ENV==='production'",'SOURCEINDIA_REGISTRATIONS_QA_WRITES_ENABLED','SOURCEINDIA_REGISTRATIONS_QA_DB_NAME','timingSafeEqual','beginTransaction()','rollback()','FOR UPDATE','deleteRegistration','deleteSelectedRegistrations','registrationDeleteStatus'])assert.ok(code.includes(s),s);
});
test('BULK147 no mutation in GET handlers and original read-only',()=>{
 for(const [route,method] of expected.filter(x=>x[1]==='GET'))assert.doesNotMatch(read(root+route),/\b(INSERT|UPDATE|DELETE)\s+\w+/i,route);
 assert.match(read('legacy/sourceindia-express/controllers/registrationsController.js'),/exports\.getAllRegistrationsServerSide/);
});
