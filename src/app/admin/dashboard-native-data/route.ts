/** BULK234: signed Admin-only, read-only native dashboard GET gateway.
 * Admin cookie has path=/admin, therefore the browser must not call /v2/api/* directly.
 * Never widen the cookie path. Never proxy to Express or accept arbitrary routes.
 */
import {type NextRequest, NextResponse} from 'next/server';
import {adminSessionCookie, readAdminSession} from '@/lib/adminSession';
import {nativeAdminGet} from '@/lib/localBulk224NativeAdminGet';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const counts=new Set([
  'sellers/count','buyers/count','categories/count','sub_categories/count',
  'item_category/count','item_sub_category/count','items/count','products/count',
  'enquiries/count',
]);
const charts=new Set(['sellers/chart','buyers/chart','enquiries/chart']);
const master='categories/master';
function reply(value:unknown,status=200){
  return NextResponse.json(value,{status,headers:{
    'Cache-Control':'private, no-store','Vary':'Cookie',
    'X-Content-Type-Options':'nosniff',
  }});
}
export async function GET(request:NextRequest){
  // The browser automatically sends this HttpOnly cookie only to /admin paths.
  if(!readAdminSession(request.cookies.get(adminSessionCookie)?.value))return reply({message:'Admin session required.'},401);
  const q=request.nextUrl.searchParams;
  if([...q.keys()].some(key=>!['resource','type'].includes(key)||q.getAll(key).length!==1))return reply({message:'Invalid dashboard request.'},400);
  const resource=q.get('resource')??'';
  const isChart=charts.has(resource),isCount=counts.has(resource),isMaster=resource===master;
  if(!isChart&&!isCount&&!isMaster)return reply({message:'Unsupported dashboard resource.'},400);
  const type=q.get('type');
  if(type!==null&&(!isChart||type!=='ALLACTIVE'))return reply({message:'Invalid chart type.'},400);
  const nativePath=resource+(type?'?type=ALLACTIVE':'');
  const upstream=await nativeAdminGet(request,nativePath,{cache:'no-store'});
  if(!upstream.ok)return reply({message:'Native dashboard read unavailable.'},upstream.status);
  let data:unknown;
  try{data=await upstream.json();}catch{return reply({message:'Invalid native dashboard response.'},502);}
  if((isCount&&(!data||typeof data!=='object'||Array.isArray(data)))||
     ((isChart||isMaster)&&!Array.isArray(data)))return reply({message:'Unexpected native dashboard response shape.'},502);
  return reply(data);
}