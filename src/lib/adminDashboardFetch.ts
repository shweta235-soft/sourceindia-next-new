import { lifecycleFetch } from "@/lib/lifecycleFetch";
/** BULK234: browser-only signed Admin dashboard API; never forward session cookies in JS.
 * The cookie stays HttpOnly and Path=/admin. This endpoint is a strict native allowlist.
 */
export async function adminDashboardFetch<T>(path:string,init:RequestInit={}):Promise<T>{
  if(typeof window==='undefined')throw new Error('Admin dashboard fetch requires the browser');
  if(typeof path!=='string'||path.length>180||path.startsWith('/')||path.includes('#'))throw new Error('Invalid dashboard API path');
  const [resource,query,extra]=path.split('?');
  if(extra!==undefined||!resource)throw new Error('Invalid dashboard API path');
  const target=new URL('/admin/dashboard-native-data',window.location.origin);
  target.searchParams.set('resource',resource);
  for(const [key,value] of new URLSearchParams(query??''))target.searchParams.append(key,value);
  const response=await lifecycleFetch(target.pathname+target.search,{
    ...init,method:'GET',credentials:'same-origin',cache:'no-store',
  });
  if(!response.ok)throw new Error(`Admin dashboard native API ${response.status}: ${resource}`);
  return response.json() as Promise<T>;
}