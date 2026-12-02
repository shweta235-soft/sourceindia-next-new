/** BULK206: 12 method/path contracts taken from the BULK203 review worklist. */
export const expected=Object.freeze([
 ['PATCH','/v2/api/item_sub_category/:id/delete_status'],
 ['PATCH','/v2/api/item_sub_category/:id/status'],
 ['GET','/v2/api/item_sub_category/by-category-subcategory-itemcategory-all/:category_id/:subcategory_id/:item_category_id'],
 ['GET','/v2/api/item_sub_category/by-category-subcategory-itemcategory/:category_id/:subcategory_id/:item_category_id'],
 ['POST','/v2/api/item_sub_category/by-selected-category-subcategory-itemcategory'],
 ['GET','/v2/api/item_sub_category/count'],
 ['DELETE','/v2/api/item_sub_category/delete-selected'],
 ['GET','/v2/api/item_sub_category/product-bar-graph'],
 ['GET','/v2/api/item_sub_category/server-side'],
 ['GET','/v2/api/item_sub_category/sourcing-interest-bar-graph'],
 ['POST','/v2/api/keywords/'],
 ['GET','/v2/api/keywords/'],
]);
export const signature=(r)=>`${r.method} ${r.path}`;
export const routeFile=(path)=>`src/app${path.replace(/\/$/,'').replace(/:([A-Za-z0-9_]+)/g,'[$1]')}/route.ts`;
export const readProbes=Object.freeze([
 {label:'Item subcategory hierarchy all, invalid IDs',path:'/v2/api/item_sub_category/by-category-subcategory-itemcategory-all/0/0/0'},
 {label:'Item subcategory hierarchy active, invalid IDs',path:'/v2/api/item_sub_category/by-category-subcategory-itemcategory/0/0/0'},
 {label:'Item subcategory count',path:'/v2/api/item_sub_category/count'},
 {label:'Item subcategory product graph',path:'/v2/api/item_sub_category/product-bar-graph'},
 {label:'Item subcategory server-side (bounded)',path:'/v2/api/item_sub_category/server-side?page=1&limit=2'},
 {label:'Item subcategory sourcing graph',path:'/v2/api/item_sub_category/sourcing-interest-bar-graph'},
 {label:'Keywords list (bounded request)',path:'/v2/api/keywords/?page=1&limit=2'},
]);
export function localOrigin(value,fallback){
 const u=new URL(value||fallback);
 if(!['127.0.0.1','localhost','[::1]'].includes(u.hostname) || !['http:','https:'].includes(u.protocol) || u.username || u.password || u.pathname!=='/' || u.search || u.hash)throw Error('BULK206 accepts only local loopback HTTP origins with no paths or credentials.');
 return u.origin;
}
export function isGetProbe(value){const v=new URL(value,'http://localhost'); if(v.origin!=='http://localhost')return false;
 return expected.some(([m,p])=> m==='GET' && new RegExp('^'+p.replace(/:[a-z_]+/gi,'[^/]+').replace(/\/$/,'')+'/?$').test(v.pathname));
}
