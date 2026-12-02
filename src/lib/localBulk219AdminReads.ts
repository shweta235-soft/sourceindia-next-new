/** BULK219: verified native read adapter for the existing Admin submissions UI.
 * Never writes data; always validates the signed Admin cookie before accessing native readers.
 * Does not modify existing read modules, uploads, or original React/Express sources.
 * Unverified User History grid stays in its existing compatibility path.
 */
import 'server-only';
import { NextRequest } from 'next/server';
import { adminSessionCookie, readAdminSession } from '@/lib/adminSession';
import { gridContacts, listContacts } from '@/lib/localBulk127Contacts';
import { emailsServerSide, getEmail } from '@/lib/localBulk142Emails';
import { membershipPlanServerSide, getMembershipPlan, listMembershipPlans } from '@/lib/localBulk141MembershipPlans';

const MAX_EXPORT_ROWS = 25000;
const noStore = { 'Cache-Control':'private, no-store', 'Vary':'Cookie', 'X-Content-Type-Options':'nosniff' };
const object = (value:unknown):Record<string,unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : {};
const word = (value:unknown):string => typeof value === 'string' || typeof value === 'number' ? String(value) : '';
const statusLabel = (value:unknown):string => value === 1 || value === '1' || value === 'Active' ? 'Active' : value === 0 || value === '0' || value === 'Inactive' ? 'Inactive' : '';
const response = (data:unknown,status=200):Response => Response.json(data,{status,headers:noStore});
const validID = (id:string) => /^[1-9]\d{0,11}$/.test(id) && Number.isSafeInteger(Number(id));

export function bulk219Supports(kind:string|null,action:string|null):boolean {
  if(process.env.SOURCEINDIA_BULK219_LEGACY_READS === '1') return false;
  if(kind==='contacts')return action===null||action==='list'||action==='export';
  if(kind==='emails')return action===null||action==='list'||action==='detail';
  if(kind==='membership_plan')return action===null||action==='list'||action==='detail'||action==='export';
  return false;
}

/** Called after the route's signed Admin session check. This helper independently repeats it. */
export async function bulk219SubmissionRead(req:NextRequest,path:string):Promise<Response|null> {
  const q=req.nextUrl.searchParams,kind=q.get('kind'),action=q.get('action');
  if(!bulk219Supports(kind,action))return null;
  if(!readAdminSession(req.cookies.get(adminSessionCookie)?.value))return response({message:'Admin session required.'},401);
  let native:Response;
  let mode:'grid'|'detail'|'export';
  if(kind==='contacts' && (action===null||action==='list') && /^contacts\/server-side\?/.test(path)){
    native=await gridContacts(new NextRequest(new URL(`/v2/api/${path}`,req.url)));mode='grid';
  }else if(kind==='contacts' && action==='export' && path==='contacts'){
    native=await listContacts();mode='export';
  }else if(kind==='emails' && (action===null||action==='list') && /^emails\/server-side\?/.test(path)){
    native=await emailsServerSide(new NextRequest(new URL(`/v2/api/${path}`,req.url)));mode='grid';
  }else if(kind==='emails' && action==='detail' && /^emails\/[1-9]\d{0,11}$/.test(path)){
    const id=path.slice('emails/'.length);if(!validID(id))return response({message:'Invalid email id.'},400);
    native=await getEmail(id);mode='detail';
  }else if(kind==='membership_plan' && (action===null||action==='list') && /^membership_plan\/server-side\?/.test(path)){
    native=await membershipPlanServerSide(new NextRequest(new URL(`/v2/api/${path}`,req.url)));mode='grid';
  }else if(kind==='membership_plan' && action==='detail' && /^membership_plan\/[1-9]\d{0,11}$/.test(path)){
    const id=path.slice('membership_plan/'.length);if(!validID(id))return response({message:'Invalid plan id.'},400);
    native=await getMembershipPlan(id);mode='detail';
  }else if(kind==='membership_plan' && action==='export' && path==='membership_plan'){
    native=await listMembershipPlans();mode='export';
  }else return null;
  if(!native.ok)return native; // Never silently turn native errors into success.
  try {
    const raw:unknown=await native.json();
    const adapt=(value:unknown)=>{
      const row=object(value);
      if(kind==='contacts')return {...row,full_name:word(row.full_name)||[word(row.fname),word(row.lname)].filter(Boolean).join(' ').trim()};
      if(kind==='emails'||kind==='membership_plan')return {...row,getStatus:word(row.getStatus)||statusLabel(row.status)};
      return row;
    };
    if(mode==='detail'){
      if(!raw||typeof raw!=='object'||Array.isArray(raw))return response({message:'Invalid detail format.'},502);
      return response(adapt(raw));
    }
    if(mode==='grid'){
      const data=object(raw),records=data.data;
      const total=Number(data.totalRecords),filtered=Number(data.filteredRecords);
      if(!Array.isArray(records)||![total,filtered].every(x=>Number.isSafeInteger(x)&&x>=0))return response({message:'Invalid native grid format.'},502);
      return response({data:records.map(adapt),totalRecords:total,filteredRecords:filtered});
    }
    if(!Array.isArray(raw))return response({message:'Invalid export format.'},502);
    if(raw.length>MAX_EXPORT_ROWS)return response({message:'Export too large; narrow the selection.'},413);
    return response(raw.map(adapt));
  }catch{return response({message:'Native read response invalid.'},502);}
}
