/** BULK205 exact audited method/path contract; no DB, HTTP or side effects. */
export const expected = Object.freeze([
 ['GET','/v2/api/categories/items'],
 ['GET','/v2/api/categories/master'],
 ['GET','/v2/api/categories/product-bar-graph'],
 ['GET','/v2/api/categories/product-categories'],
 ['GET','/v2/api/categories/seller-bar-graph'],
 ['GET','/v2/api/categories/sub-category-item'],
 ['GET','/v2/api/categories/sub-items'],
 ['POST','/v2/api/item_sub_category/'],
 ['GET','/v2/api/item_sub_category/'],
 ['GET','/v2/api/item_sub_category/:id'],
 ['PUT','/v2/api/item_sub_category/:id'],
 ['DELETE','/v2/api/item_sub_category/:id'],
]);
export const key = (r) => `${r.method} ${r.path}`;
export const routeFile = (path) => `src/app${path.replace(/\/$/,'').replace(/:([\w]+)/g,'[$1]')}/route.ts`;
export const probes = Object.freeze([
 ['Categories items unknown slug','/v2/api/categories/items?slug=__bulk205_unknown__'],
 ['Categories product graph','/v2/api/categories/product-bar-graph'],
 ['Categories seller graph','/v2/api/categories/seller-bar-graph'],
 ['Categories sub-category unknown slug','/v2/api/categories/sub-category-item?slug=__bulk205_unknown__'],
 ['Categories sub-items unknown slug','/v2/api/categories/sub-items?slug=__bulk205_unknown__'],
 ['Item subcategory missing ID','/v2/api/item_sub_category/999999999999999'],
]);
export function localBase(value, fallback){
 const u=new URL(value||fallback);
 if(!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||u.pathname!=='/')
  throw Error('Only local loopback server origins are allowed for BULK205 reads.');
 return u.origin;
}
