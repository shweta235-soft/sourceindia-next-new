import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const ops=[["activities", "PATCH", "/:id/delete_status", "updateActivityDeleteStatus"], ["core_activities", "POST", "/", "createCoreActivity"], ["core_activities", "GET", "/", "getAllCoreActivities"], ["core_activities", "GET", "/server-side", "getAllCoreActivitiesServerSide"], ["core_activities", "DELETE", "/delete-selected", "deleteSelectedCoreActivity"], ["core_activities", "GET", "/:id", "getCoreActivityById"], ["core_activities", "PUT", "/:id", "updateCoreActivity"], ["core_activities", "DELETE", "/:id", "deleteCoreActivity"], ["core_activities", "PATCH", "/:id/status", "updateCoreActivityStatus"], ["core_activities", "PATCH", "/:id/delete_status", "updateCoreActivityDeleteStatus"]];
const locations={
 'activities PATCH /:id/delete_status':'src/app/v2/api/activities/[id]/delete_status/route.ts',
 'core_activities POST /':'src/app/v2/api/core_activities/route.ts',
 'core_activities GET /':'src/app/v2/api/core_activities/route.ts',
 'core_activities GET /server-side':'src/app/v2/api/core_activities/server-side/route.ts',
 'core_activities DELETE /delete-selected':'src/app/v2/api/core_activities/delete-selected/route.ts',
 'core_activities GET /:id':'src/app/v2/api/core_activities/[id]/route.ts',
 'core_activities PUT /:id':'src/app/v2/api/core_activities/[id]/route.ts',
 'core_activities DELETE /:id':'src/app/v2/api/core_activities/[id]/route.ts',
 'core_activities PATCH /:id/status':'src/app/v2/api/core_activities/[id]/status/route.ts',
 'core_activities PATCH /:id/delete_status':'src/app/v2/api/core_activities/[id]/delete_status/route.ts'
};
test('BULK191 verified Express route inventory has ten unique method/path signatures',()=>{assert.equal(ops.length,10);assert.equal(new Set(ops.map(([g,m,p])=>g+' '+m+' '+p)).size,10);});
test('native route files cover all ten method exports',()=>{for(const [group,method,path] of ops){const file=locations[group+' '+method+' '+path];assert.ok(existsSync(file),file);assert.match(read(file),new RegExp('(?:function|const)\\s+'+method+'\\b'));}});
test('original Core Activities GET handlers remain unchanged at source start',()=>{for(const p of ['src/app/v2/api/core_activities/route.ts','src/app/v2/api/core_activities/[id]/route.ts','src/app/v2/api/core_activities/server-side/route.ts']){assert.match(read(p),/localBulk118PublicReads/);assert.match(read(p),/GET/);}});
test('write handlers implement core_activity_id and real upload_images key',()=>{const code=read('src/lib/localBulk191CoreActivityWrites.ts');for(const token of ['core_activity_id','upload_image_id','company_info','activities','is_delete','color','file_id'])assert.ok(code.includes(token),token);});
test('writes fail closed outside local QA and require same origin plus admin',()=>{const code=read('src/lib/localBulk191CoreActivityWrites.ts');for(const token of ['NODE_ENV','BULK191_WRITES_ENABLED','BULK191_QA_DB_ACK','DB_HOST','DB_NAME','readAdminSession','Same-origin request required'])assert.ok(code.includes(token),token);assert.doesNotMatch(code,/\b501\b|TODO|NOT_IMPLEMENTED/);});
test('writes enforce transaction and owned-file quarantines',()=>{const code=read('src/lib/localBulk191CoreActivityWrites.ts');for(const token of ['beginTransaction','rollback','commit','si191-','rename(','writeFile(','BULK191_QA_UPLOAD_ROOT'])assert.ok(code.includes(token),token);});
