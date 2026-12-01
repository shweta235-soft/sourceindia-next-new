import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const read=p=>readFileSync(join(process.cwd(),p),'utf8');
const operations=[["faqs", "PATCH", "/:id/status", "updateFaqStatus"], ["faqs", "PATCH", "/:id/delete_status", "updateFaqDeleteStatus"], ["seo_pages", "POST", "/", "createSeoPages"], ["seo_pages", "PUT", "/:id", "updateSeoPages"], ["seo_pages", "DELETE", "/:id", "deleteSeoPages"], ["activities", "POST", "/", "createActivity"], ["activities", "DELETE", "/delete-selected", "deleteSelectedActivity"], ["activities", "PUT", "/:id", "updateActivity"], ["activities", "DELETE", "/:id", "deleteActivity"], ["activities", "PATCH", "/:id/status", "updateActivityStatus"]];
const legacy={faqs:['faqRoutes.js','faqController.js','faqController'],seo_pages:['seoPagesRoutes.js','seoPagesController.js','seoPagesController'],activities:['activityRoutes.js','activityController.js','activityController']};
const routePath=(group,path)=>'src/app/v2/api/'+group+(path==='/'?'':path.replaceAll(':id','[id]'))+'/route.ts';
const helpers=['src/lib/localBulk190FaqWrites.ts','src/lib/localBulk190SeoWrites.ts','src/lib/localBulk190ActivityWrites.ts'];
// The following signatures are pinned from the archived Express project snapshot used
// for BULK190 construction. If the legacy source exists in the local repo, verify it too.
const expectedRegistrations = [
  'faqs PATCH /:id/status faqController.updateFaqStatus',
  'faqs PATCH /:id/delete_status faqController.updateFaqDeleteStatus',
  'seo_pages POST / seoPagesController.createSeoPages',
  'seo_pages PUT /:id seoPagesController.updateSeoPages',
  'seo_pages DELETE /:id seoPagesController.deleteSeoPages',
  'activities POST / activityController.createActivity',
  'activities DELETE /delete-selected activityController.deleteSelectedActivity',
  'activities PUT /:id activityController.updateActivity',
  'activities DELETE /:id activityController.deleteActivity',
  'activities PATCH /:id/status activityController.updateActivityStatus',
 ];
test('BULK190 exactly ten archived Express route-to-controller mappings',()=>{
 assert.equal(operations.length,10);
 assert.equal(new Set(expectedRegistrations).size,10);
 assert.deepEqual(operations.map(([g,m,p,h])=>g+' '+m+' '+p+' '+legacy[g][2]+'.'+h),expectedRegistrations);
 for(const [g,method,path,fn] of operations){
  const [routes,ctrl,prefix]=legacy[g];
  const route='legacy/sourceindia-express/routes/'+routes;
  const controller='legacy/sourceindia-express/controllers/'+ctrl;
  assert.equal(existsSync(route),existsSync(controller),'Legacy source pair must be complete');
  if(existsSync(route)){
   assert.ok(read(route).includes(`router.${method.toLowerCase()}('${path}', ${prefix}.${fn})`));
   assert.ok(read(controller).includes('exports.'+fn+' ='));
  }
 }
});
test('BULK190 native route exports exist with correct methods',()=>{
 for(const [group,method,path] of operations){const route=routePath(group,path);assert.ok(existsSync(route),route);assert.ok(read(route).includes('function '+method+'('),route+' '+method);assert.match(read(route),/localBulk190/);}
});
test('BULK190 preserves pre-existing native GET routes',()=>{
 for(const route of ['src/app/v2/api/seo_pages/route.ts','src/app/v2/api/seo_pages/[id]/route.ts','src/app/v2/api/activities/route.ts','src/app/v2/api/activities/[id]/route.ts'])assert.match(read(route),/export (?:async )?(?:function|const) GET(?:\s*=|\s*\()/);
});
test('BULK190 exact legacy SQL keys and state flags',()=>{
 const faq=read(helpers[0]),seo=read(helpers[1]),activity=read(helpers[2]);for(const key of ['faqs','faq_id','is_delete','status'])assert.ok(faq.includes(key),key);for(const key of ['seo_pages','seo_page_id','meta_image','meta_description','upload/seo'])assert.ok(seo.includes(key),key);for(const key of ['activities','activity_id','coreactivity','core_activities','core_activity_id','is_delete'])assert.ok(activity.includes(key),key);
});
test('BULK190 strict QA gate, same origin and admin authentication',()=>{
 for(const helper of helpers){const t=read(helper);for(const key of ['BULK190_WRITES_ENABLED','BULK190_QA_DB_ACK','NODE_ENV','DB_HOST','DB_NAME','readAdminSession','Same-origin request required','beginTransaction','rollback','commit'])assert.ok(t.includes(key),helper+' '+key);assert.doesNotMatch(t,/\b501\b|TODO|NOT_IMPLEMENTED/);}
});
test('BULK190 owns all uploaded SEO images, uses staging for delete and validates signatures',()=>{
 const seo=read(helpers[1]);for(const name of ['BULK190_QA_UPLOAD_ROOT','si190-','isAbsolute','realpath','writeFile','unlink','rename','randomBytes','Image signature mismatch'])assert.ok(seo.includes(name),name);assert.match(seo,/QA media|QA storage|QA-owned/);
});
