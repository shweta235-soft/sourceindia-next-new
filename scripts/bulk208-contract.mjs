/** BULK208 audited method/path contracts. Fail closed if report drifts. */
export const EXPECTED_MASTER_COUNT = 516;
export const BULK = 'BULK208';
export const EXPECTED = Object.freeze([
 ['GET','/v2/api/keywords/server-side','keywords'],
 ['GET','/v2/api/keywords/sourcing-interest-bar-graph','keywords'],
 ['POST','/v2/api/sellers/','sellers'],
 ['GET','/v2/api/sellers/','sellers'],
 ['GET','/v2/api/sellers/:id','sellers'],
 ['PUT','/v2/api/sellers/:id','sellers'],
 ['DELETE','/v2/api/sellers/:id','sellers'],
 ['PATCH','/v2/api/sellers/:id/account_status','sellers'],
 ['PATCH','/v2/api/sellers/:id/delete_status','sellers'],
 ['GET','/v2/api/sellers/chart','sellers'],
 ['GET','/v2/api/sellers/get-email-template','sellers'],
 ['POST','/v2/api/sellers/messages','sellers'],
]);
const METHODS = new Set(['GET','POST','PUT','PATCH','DELETE']);
const VALID_PATH = /^\/v2\/api\/[a-z_][a-z0-9_-]*(?:\/(?:[a-z][a-z0-9_-]*|:[a-z_][a-z0-9_]*))*\/?$/i;
export function loadBatch(audit){
 if(audit?.total_original!==EXPECTED_MASTER_COUNT)throw Error('BULK208 needs exact 516-route source audit.');
 const batch=audit.batches?.find(x=>x.id===BULK);
 if(!batch||batch.routes?.length!==12)throw Error('BULK208 audit batch must contain 12 operations.');
 const seen=new Set();
 return batch.routes.map((r,i)=>{
  const expected=EXPECTED[i];
  if(!expected||r.method!==expected[0]||r.path!==expected[1]||r.module!==expected[2]||!METHODS.has(r.method)||!VALID_PATH.test(r.path))throw Error('BULK208 audited route mismatch at row '+(i+1));
  const key=r.method+' '+r.path;
  if(seen.has(key))throw Error('Duplicated route '+key);
  seen.add(key);
  return {method:r.method,path:r.path,module:r.module,flags:Array.isArray(r.flags)?r.flags:[]};
 });
}
export function routeFile(path){
 if(!VALID_PATH.test(path))throw Error('Invalid route pathname');
 return 'src/app'+path.replace(/\/$/,'').replace(/:([a-z_][a-z0-9_]*)/gi,'[$1]')+'/route.ts';
}
export function methodExported(source,method){
 if(!METHODS.has(method))return false;
 return new RegExp('\\bexport\\s+(?:(?:async)\\s+)?(?:function|const)\\s+'+method+'\\b|\\bexport\\s*\\{[^}]*\\b'+method+'\\b').test(source);
}
// Hardcoded strict whitelist: never use audit contents to formulate arbitrary GETs.
export const PROBES=Object.freeze([
 {signature:'GET /v2/api/keywords/server-side',label:'Keywords server-side (bounded)',url:'/v2/api/keywords/server-side?page=1&limit=2',statuses:[200]},
 {signature:'GET /v2/api/keywords/sourcing-interest-bar-graph',label:'Keywords sourcing graph',url:'/v2/api/keywords/sourcing-interest-bar-graph',statuses:[200]},
 {signature:'GET /v2/api/sellers/',label:'Sellers list unauthenticated',url:'/v2/api/sellers/',statuses:[401]},
 {signature:'GET /v2/api/sellers/:id',label:'Sellers detail unauthenticated',url:'/v2/api/sellers/0',statuses:[401]},
 {signature:'GET /v2/api/sellers/chart',label:'Sellers chart unauthenticated',url:'/v2/api/sellers/chart',statuses:[401]},
 {signature:'GET /v2/api/sellers/get-email-template',label:'Seller email template unauthenticated',url:'/v2/api/sellers/get-email-template',statuses:[401]},
]);
export const safeProbes=routes=>{const sigs=new Set(routes.map(r=>r.method+' '+r.path));return PROBES.filter(p=>sigs.has(p.signature));};
export function assertSafeProbe(p){
 if(!PROBES.some(q=>q.signature===p.signature&&q.url===p.url))throw Error('Unsafe HTTP probe blocked');
 if(/(?:\/all(?:[/?]|$)|\/send-mail(?:[/?]|$)|\/cron(?:[/?]|$))/.test(p.url))throw Error('Potential mutating GET prohibited');
}
export function loopbackOrigin(str,fallback='http://127.0.0.1:3000/'){
 const u=new URL(str||fallback);
 if(!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||!['http:','https:'].includes(u.protocol)||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Only bare loopback HTTP(S) origins permitted');
 return u.origin;
}
