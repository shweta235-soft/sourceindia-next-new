/** BULK209 exact audit-anchored 12-route contract. All request probes are immutable and explicitly whitelisted. */
export const BULK='BULK209';
export const ORIGINAL_COUNT=516;
export const EXPECTED=Object.freeze([
 ['GET','/v2/api/sellers/seller-categories','sellers'],
 ['GET','/v2/api/sellers/seller-message/:user_id','sellers'],
 ['GET','/v2/api/sellers/seller-subcategories','sellers'],
 ['GET','/v2/api/sellers/seller-subcategories-by-user','sellers'],
 ['POST','/v2/api/sellers/send-mail','sellers'],
 ['GET','/v2/api/sellers/trends','sellers'],
 ['GET','/v2/api/location/cities','location'],
 ['GET','/v2/api/location/cities/:state_id','location'],
 ['GET','/v2/api/location/countries','location'],
 ['GET','/v2/api/location/pincode/:pin','location'],
 ['GET','/v2/api/location/states','location'],
 ['GET','/v2/api/location/states/:country_id','location'],
]);
const METHOD_SET=new Set(['GET','POST','PUT','PATCH','DELETE']);
const VALID_PATH=/^\/v2\/api\/[a-z_][a-z0-9_-]*(?:\/(?:[a-z][a-z0-9_-]*|:[a-z_][a-z0-9_]*))*\/?$/i;
export function loadBatch(audit){
 if(audit?.total_original!==ORIGINAL_COUNT)throw Error('BULK209 requires the 516 registration master audit.');
 const batch=audit.batches?.find(b=>b.id===BULK);
 if(!batch||batch.routes?.length!==EXPECTED.length)throw Error('BULK209 audit must contain exactly 12 operations.');
 const seen=new Set();
 return batch.routes.map((r,i)=>{
  const e=EXPECTED[i];
  if(r.method!==e[0]||r.path!==e[1]||r.module!==e[2]||!METHOD_SET.has(r.method)||!VALID_PATH.test(r.path))throw Error(`BULK209 audit drift at operation ${i+1}: ${r.method} ${r.path}`);
  const key=r.method+' '+r.path;
  if(seen.has(key))throw Error('Duplicate operation: '+key);
  seen.add(key);
  return {method:r.method,path:r.path,module:r.module,flags:Array.isArray(r.flags)?r.flags:[]};
 });
}
export function routeFile(path){
 if(!VALID_PATH.test(path))throw Error('Invalid audited pathname.');
 return 'src/app'+path.replace(/\/$/,'').replace(/:([a-z_][a-z0-9_]*)/gi,'[$1]')+'/route.ts';
}
export function methodExported(code,method){
 if(!METHOD_SET.has(method))return false;
 const named=new RegExp('\\bexport\\s+(?:(?:async)\\s+)?(?:function|const)\\s+'+method+'\\b');
 const aliased=new RegExp('\\bexport\\s*\\{[^}]*\\b'+method+'\\b');
 return named.test(code)||aliased.test(code);
}
// We only send anonymous GETs. 6 location operations remain statically reviewed;
// unbounded lists and PIN external-lookup are excluded from HTTP probes intentionally.
export const PROBES=Object.freeze([
 {signature:'GET /v2/api/sellers/seller-categories',label:'Seller categories auth boundary',url:'/v2/api/sellers/seller-categories',status:[401]},
 {signature:'GET /v2/api/sellers/seller-message/:user_id',label:'Seller message detail auth boundary',url:'/v2/api/sellers/seller-message/0',status:[401]},
 {signature:'GET /v2/api/sellers/seller-subcategories',label:'Seller subcategories auth boundary',url:'/v2/api/sellers/seller-subcategories',status:[401]},
 {signature:'GET /v2/api/sellers/seller-subcategories-by-user',label:'Seller subcategories-by-user auth boundary',url:'/v2/api/sellers/seller-subcategories-by-user',status:[401]},
 {signature:'GET /v2/api/sellers/trends',label:'Seller trends auth boundary',url:'/v2/api/sellers/trends?period=day',status:[401]},
 {signature:'GET /v2/api/location/cities/:state_id',label:'Locations cities by state (bounded)',url:'/v2/api/location/cities/1',status:[200]},
 {signature:'GET /v2/api/location/countries',label:'Locations countries',url:'/v2/api/location/countries',status:[200]},
 {signature:'GET /v2/api/location/states/:country_id',label:'Locations states by country (bounded)',url:'/v2/api/location/states/101',status:[200]},
]);
export function approvedProbes(routes){const sigs=new Set(routes.map(r=>r.method+' '+r.path));return PROBES.filter(p=>sigs.has(p.signature));}
export function assertSafeProbe(probe){
 if(!PROBES.some(p=>p===probe||p.signature===probe.signature&&p.url===probe.url))throw Error('Not in immutable safe GET whitelist.');
 if(!probe.url.startsWith('/v2/api/')||/(?:\/pincode\/|\/send-mail(?:[/?]|$)|\/sendmail-cron(?:[/?]|$)|\/all(?:[/?]|$))/.test(probe.url))throw Error('Potential side effect request prohibited.');
}
export function loopbackOrigin(value,fallback='http://127.0.0.1:3000/'){
 if(!value&&!fallback)throw Error('Origin required.');
 const u=new URL(value||fallback);
 if(!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||!['http:','https:'].includes(u.protocol)||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Only bare HTTP(S) loopback origins are accepted.');
 return u.origin;
}
