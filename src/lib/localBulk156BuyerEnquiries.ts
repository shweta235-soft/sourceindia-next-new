/** BULK156: native Express /buyerenquiry read module. No write routes exist in source. */
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {localAccountDatabase,accountById} from '@/lib/localAccountDatabase';
import {authorizedAdminFaq} from '@/lib/localAdminFaqAuth';
import {verifyLocalAuthToken} from '@/lib/localAuthToken';
import {bearerAuthorization} from '@/lib/accountSession';

const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Authorization'}});
const positive=(value:string|null)=>value&&/^[1-9][0-9]{0,14}$/.test(value)&&Number.isSafeInteger(Number(value))?Number(value):null;
const sortable:Record<string,string>={id:'b.buyerenquiry_id',title:'b.title',message:'b.message',user_id:'b.user_id',reciever_id:'b.reciever_id',created_at:'b.created_at',updated_at:'b.updated_at'};
type Q={page:number;limit:number;search:string;userId:number|null;companyId:number|null;status:string;sortBy:string;sort:'ASC'|'DESC'};
function params(req:NextRequest):Q|null{
 const p=req.nextUrl.searchParams;
 if([...p.keys()].some(k=>!['page','limit','search','user_id','company_id','status','sortBy','sort'].includes(k)||p.getAll(k).length!==1))return null;
 const page=p.get('page')??'1', limit=p.get('limit')??'10', search=p.get('search')??'', sort=p.get('sort')??'DESC', sortBy=p.get('sortBy')??'id',status=p.get('status')??'';
 if(!/^[1-9]\d{0,3}$/.test(page)||!/^[1-9]\d{0,2}$/.test(limit)||Number(page)>1000||Number(limit)>100||search.length>120||/[\x00-\x1f]/.test(search)||!sortable[sortBy]||!['ASC','DESC'].includes(sort.toUpperCase())||status.length>20)return null;
 const user=p.get('user_id'),company=p.get('company_id');
 if((user&&!positive(user))||(company&&!positive(company)))return null;
 return {page:Number(page),limit:Number(limit),search,userId:positive(user),companyId:positive(company),status,sortBy,sort:sort.toUpperCase() as 'ASC'|'DESC'};
}
function nested(row:RowDataPacket,mode:'admin'|'user'){
 const {sender_id,sender_fname,sender_lname,sender_company_id,sender_org_id,sender_org_name,sender_org_slug,receiver_id,receiver_fname,receiver_lname,receiver_company_id,receiver_org_id,receiver_org_name,receiver_org_slug,...base}=row;
 const company=(id:unknown,name:unknown,slug:unknown)=>id==null?null:mode==='user'?{organization_name:name,organization_slug:slug}:{id,organization_name:name,organization_slug:slug};
 const receiver=receiver_id==null?null:{id:receiver_id,fname:receiver_fname,lname:receiver_lname,company_id:receiver_company_id,company_info:company(receiver_org_id,receiver_org_name,receiver_org_slug)};
 return mode==='user'?{...base,receiver}:{...base,sender:sender_id==null?null:{id:sender_id,fname:sender_fname,lname:sender_lname,company_id:sender_company_id,company_info:company(sender_org_id,sender_org_name,sender_org_slug)},receiver};
}
const joins=` LEFT JOIN users s ON s.user_id=b.user_id
 LEFT JOIN company_info sc ON sc.company_id=s.company_id
 LEFT JOIN users r ON r.user_id=b.reciever_id
 LEFT JOIN company_info rc ON rc.company_id=r.company_id`;
const select=`SELECT b.buyerenquiry_id AS id,b.uuid,b.user_id,b.title,b.message,b.reciever_id,b.created_at,b.updated_at,
 s.user_id AS sender_id,s.fname AS sender_fname,s.lname AS sender_lname,s.company_id AS sender_company_id,
 sc.company_id AS sender_org_id,sc.organization_name AS sender_org_name,sc.organization_slug AS sender_org_slug,
 r.user_id AS receiver_id,r.fname AS receiver_fname,r.lname AS receiver_lname,r.company_id AS receiver_company_id,
 rc.company_id AS receiver_org_id,rc.organization_name AS receiver_org_name,rc.organization_slug AS receiver_org_slug
 FROM buyerenquiry b${joins}`;
async function userFromJwt(req:NextRequest){
 const auth=bearerAuthorization(req.headers.get('authorization'));
 if(!auth)return null;
 const claim=verifyLocalAuthToken(auth.replace(/^Bearer /i,''),process.env.LOCAL_AUTH_JWT_SECRET);
 if(!claim)return null;
 const account=await accountById(claim.id);
 return account&&account.email===claim.email&&account.is_seller===claim.is_seller?account:null;
}
export async function buyerEnquiryGet(req:NextRequest,view:'admin-list'|'admin'|'user'){
 const q=params(req);
 if(!q)return reply({message:'Invalid query parameters.'},400);
 if(view!=='user'&&!authorizedAdminFaq(req))return reply({message:'Admin session required.'},401);
 const db=localAccountDatabase();if(!db)return reply({message:'Local database not configured.'},503);
 try{
  const loggedIn=view==='user'?await userFromJwt(req):null;
  if(view==='user'&&!loggedIn)return reply({message:'Please sign in again.'},401);
  // User identity comes from signed JWT, never caller-controlled query parameters.
  if(view==='user'&&q.userId!==null&&q.userId!==loggedIn!.id)return reply({message:'Forbidden.'},403);
  const where:string[]=[],values:(string|number)[]=[];
  if(view==='user'){
   if(q.search){where.push('(b.title LIKE ? OR b.message LIKE ?)');values.push(`%${q.search}%`,`%${q.search}%`);}
   else{where.push('(b.user_id=? OR b.reciever_id=?)');values.push(loggedIn!.id,loggedIn!.id);}
   // Source controller accidentally replaces user scoping with search. Preserve authorized scoping instead.
   if(q.search){where.push('(b.user_id=? OR b.reciever_id=?)');values.push(loggedIn!.id,loggedIn!.id);}
   if(q.status)return reply({message:'Status filtering is unavailable: source buyerenquiry model has no status column.'},400);
  }else{
   if(q.search){where.push('(b.title LIKE ? OR b.message LIKE ?)');values.push(`%${q.search}%`,`%${q.search}%`);}
   if(q.userId){where.push('b.user_id=?');values.push(q.userId);}
   if(q.companyId){where.push('s.company_id=?');values.push(q.companyId);}
  }
  const clause=where.length?' WHERE '+where.join(' AND '):'';
  const [counts]=await db.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM buyerenquiry b${view==='user'?'':joins}${clause}`,values);
  const total=Number(counts[0]?.total??0);
  const order=view==='user'?'b.created_at DESC':`${sortable[q.sortBy]} ${q.sort}`;
  const [rows]=await db.query<RowDataPacket[]>(`${select}${clause} ORDER BY ${order} LIMIT ? OFFSET ?`,[...values,q.limit,(q.page-1)*q.limit]);
  return reply({data:rows.map(r=>nested(r,view==='user'?'user':'admin')),filteredRecords:total,totalRecords:total});
 }catch{return reply({message:'Buyer enquiries temporarily unavailable.'},503);}
}
