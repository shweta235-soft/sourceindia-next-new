/** BULK207 candidate source: the LOCAL BULK203 audit; do not guess route lists. */
export const EXPECTED_MASTER_COUNT = 516;
export const BULK = 'BULK207';
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const PATH_FORMAT = /^\/v2\/api\/[a-z_][a-z0-9_-]*(?:\/(?:[a-z][a-z0-9_-]*|:[a-z_][a-z0-9_]*))*\/?$/i;
const EXCLUDED = new Set(['home_banners','tickets','front_menu','settings','membership_plan','membership_plans','emails','interest_categories','interest_subcategories','newsletter_circulars','registrations','user_activity','seller_mail_histories','sub_admin','sub_categories','faq_categories','faqcategories']);
export function loadBatch(doc) {
  if (doc?.total_original !== EXPECTED_MASTER_COUNT) throw Error('Original Express inventory must contain 516 registrations.');
  const batch = doc?.batches?.find(x => x?.id === BULK);
  if (!batch || batch.routes?.length !== 12) throw Error('BULK207 requires exactly 12 local BULK203 audited operations.');
  const signatures = new Set();
  const routes = batch.routes.map((r, index) => {
    if (!ALLOWED_METHODS.has(r.method) || !PATH_FORMAT.test(r.path) || typeof r.module !== 'string' || EXCLUDED.has(r.module)) {
      throw Error(`Unsafe/invalid/excluded audited operation at row ${index + 1}.`);
    }
    const signature = `${r.method} ${r.path}`;
    if (signatures.has(signature)) throw Error(`Duplicate audited route: ${signature}`);
    signatures.add(signature);
    return {method:r.method,path:r.path,module:r.module,flags:Array.isArray(r.flags)?r.flags:[]};
  });
  return routes;
}
export function routeFile(path) {
  if (!PATH_FORMAT.test(path)) throw Error('Invalid API route path');
  return 'src/app' + path.replace(/\/$/,'').replace(/:([a-z_][a-z0-9_]*)/gi, '[$1]') + '/route.ts';
}
export function exportedMethod(source, method) {
  if (!ALLOWED_METHODS.has(method)) return false;
  return new RegExp(`\\bexport\\s+(?:(?:async)\\s+)?(?:function|const|\\{)\\s*${method}\\b`).test(source);
}
// An original legacy GET /keywords/all can change data. Never probe it as a GET.
// Only these concrete, deliberately bounded/id-invalid read requests are approved.
export const PROBE_CATALOG = Object.freeze([
  {signature:'GET /v2/api/keywords/count', path:'/v2/api/keywords/count', label:'Keywords count', statuses:[200]},
  {signature:'GET /v2/api/keywords/server-side', path:'/v2/api/keywords/server-side?page=1&limit=2', label:'Keywords server-side bounded', statuses:[200]},
  {signature:'GET /v2/api/keywords/product-bar-graph', path:'/v2/api/keywords/product-bar-graph', label:'Keywords product graph', statuses:[200]},
  {signature:'GET /v2/api/keywords/sourcing-interest-bar-graph', path:'/v2/api/keywords/sourcing-interest-bar-graph', label:'Keywords sourcing graph', statuses:[200]},
  {signature:'GET /v2/api/keywords/by-subcategory/:id', path:'/v2/api/keywords/by-subcategory/0', label:'Keywords by-subcategory invalid ID', statuses:[400]},
  {signature:'GET /v2/api/keywords/by-category-subcategory-itemcategory-all/:category_id/:subcategory_id/:item_category_id', path:'/v2/api/keywords/by-category-subcategory-itemcategory-all/0/0/0', label:'Keywords hierarchy all invalid IDs', statuses:[400]},
  {signature:'GET /v2/api/keywords/by-category-subcategory-itemcategory/:category_id/:subcategory_id/:item_category_id', path:'/v2/api/keywords/by-category-subcategory-itemcategory/0/0/0', label:'Keywords hierarchy active invalid IDs', statuses:[400]},
  {signature:'GET /v2/api/keywords/:id', path:'/v2/api/keywords/0', label:'Keywords detail invalid ID', statuses:[400,404]},
  {signature:'GET /v2/api/keywords/', path:'/v2/api/keywords/?page=1&limit=2', label:'Keywords bounded list', statuses:[200]},
]);
export const selection=(routes)=>{
  const signatures=new Set(routes.map(r=>`${r.method} ${r.path}`));
  return PROBE_CATALOG.filter(p=>signatures.has(p.signature));
};
export function localOrigin(value, fallback = 'http://127.0.0.1:3000/') {
  const u = new URL(value || fallback);
  if (!['127.0.0.1','localhost','[::1]'].includes(u.hostname) || !['http:','https:'].includes(u.protocol) || u.username || u.password || u.pathname!=='/' || u.search || u.hash) {
    throw Error('BULK207 accepts only bare local loopback HTTP(S) origins.');
  }
  return u.origin;
}
export function assertSafeProbe(probe) {
  if (!PROBE_CATALOG.some(p=>p.signature===probe.signature && p.path===probe.path)) throw Error('Unapproved GET probe.');
  if (probe.path.includes('/keywords/all')) throw Error('Refusing legacy mutating GET /keywords/all.');
}
