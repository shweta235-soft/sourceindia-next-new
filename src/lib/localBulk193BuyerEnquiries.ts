/** BULK193: Buyer Enquiry and Admin Open Enquiry native read contracts.
 * Source: buyerEnquiryRoutes.js, buyerEnquiryController.js, adminEnquiriesRoutes.js,
 * openEnquiriesController.js, OpenEnquiries.js, BuyerEnquiry.js (original archive).
 * No DB writes. Admin endpoints require server-configured API token; user endpoint
 * requires a verified local account JWT matching the requested user_id.
 */
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {timingSafeEqual} from 'node:crypto';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {verifyLocalAuthToken} from '@/lib/localAuthToken';

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
const validId=(raw:string|null)=>raw&&/^[1-9]\d{0,14}$/.test(raw)&&Number.isSafeInteger(Number(raw))?Number(raw):null;
const escapeLike=(s:string)=>s.replace(/[\\%_]/g,x=>'\\'+x);
const equal=(a:string,b:string)=>{
  const aa=Buffer.from(a),bb=Buffer.from(b);
  return aa.length===bb.length&&timingSafeEqual(aa,bb);
};
function adminAllowed(req:NextRequest):boolean{
  const expected=process.env.SOURCEINDIA_ADMIN_READ_API_TOKEN??'';
  const supplied=req.headers.get('authorization')??'';
  // Explicit non-guessable server credential, separate from a public user JWT.
  return expected.length>=32&&expected.length<=512&&supplied.startsWith('Bearer ')&&equal(supplied.slice(7),expected);
}
function userAllowed(req:NextRequest,id:number):boolean{
 const raw=req.headers.get('authorization')??'';
 if(!raw.startsWith('Bearer '))return false;
 const jwt=verifyLocalAuthToken(raw.slice(7),process.env.LOCAL_AUTH_JWT_SECRET);
 return jwt?.id===id;
}
const numberParam=(value:string|null,defaultValue:number,max:number)=>{
 if(value===null)return defaultValue;
 return /^[1-9]\d{0,5}$/.test(value)&&Number(value)<=max?Number(value):null;
};
const sorting:Record<string,string>={id:'b.buyerenquiry_id',title:'b.title',created_at:'b.created_at',updated_at:'b.updated_at',user_id:'b.user_id',reciever_id:'b.reciever_id'};
type Filter={where:string,args:(number|string)[]};
function query(req:NextRequest,mode:'admin'|'user',userId:number|null):{where:string,args:(number|string)[],limit:number,offset:number,order:string}|null{
 const p=req.nextUrl.searchParams;
 const page=numberParam(p.get('page'),1,100000),limit=numberParam(p.get('limit'),10,100);
 if(page===null||limit===null||!Number.isSafeInteger((page-1)*limit))return null;
 const search=p.get('search')??'';
 if(search.length>160)return null;
 const where:string[]=[],args:(string|number)[]=[];
 if(mode==='user'){
   // Legacy `where[Op.or]` overwrites identity conditions on search.
   // Keep identity restriction to prevent fetching other users' messages.
   where.push('(b.user_id=? OR b.reciever_id=?)');args.push(userId!,userId!);
 } else {
   const uid=p.get('user_id');if(uid){const id=validId(uid);if(!id)return null;where.push('b.user_id=?');args.push(id);}
   const company=p.get('company_id');if(company){const id=validId(company);if(!id)return null;where.push('sender.company_id=?');args.push(id);}
 }
 if(search){where.push('(b.title LIKE ? ESCAPE "\\\\" OR b.message LIKE ? ESCAPE "\\\\")');const s=`%${escapeLike(search)}%`;args.push(s,s);}
 if(mode==='user'&&p.has('status'))return null; // status column not present in original model
 const by=p.get('sortBy')??'id';
 const sort=mode==='user'?'b.created_at':sorting[by]??'b.buyerenquiry_id';
 const direction=mode==='user'?'DESC':p.get('sort')==='ASC'?'ASC':'DESC';
 return {where:where.length?' WHERE '+where.join(' AND '):'',args,limit,offset:(page-1)*limit,order:`${sort} ${direction}`};
}
const base=` FROM buyerenquiry b
LEFT JOIN users sender ON sender.user_id=b.user_id
LEFT JOIN company_info sc ON sc.company_id=sender.company_id
LEFT JOIN users receiver ON receiver.user_id=b.reciever_id
LEFT JOIN company_info rc ON rc.company_id=receiver.company_id`;
const projection=`SELECT b.buyerenquiry_id AS id,b.uuid,b.user_id,b.title,b.message,b.reciever_id,b.created_at,b.updated_at,
 sender.user_id AS sender_id,sender.fname AS sender_fname,sender.lname AS sender_lname,sender.company_id AS sender_company_id,
 sc.company_id AS sender_co_id,sc.organization_name AS sender_org,sc.organization_slug AS sender_slug,
 receiver.user_id AS receiver_id,receiver.fname AS receiver_fname,receiver.lname AS receiver_lname,receiver.company_id AS receiver_company_id,
 rc.company_id AS receiver_co_id,rc.organization_name AS receiver_org,rc.organization_slug AS receiver_slug`;
function shaped(r:RowDataPacket,mode:'admin'|'user'){
 const sender=r.sender_id==null?null:{id:r.sender_id,fname:r.sender_fname,lname:r.sender_lname,company_id:r.sender_company_id,
  company_info:r.sender_co_id==null?null:{id:r.sender_co_id,organization_name:r.sender_org,organization_slug:r.sender_slug}};
 const receiver=r.receiver_id==null?null:{id:r.receiver_id,fname:r.receiver_fname,lname:r.receiver_lname,company_id:r.receiver_company_id,
  company_info:r.receiver_co_id==null?null:mode==='user'?{organization_name:r.receiver_org,organization_slug:r.receiver_slug}:{id:r.receiver_co_id,organization_name:r.receiver_org,organization_slug:r.receiver_slug}};
 const item={id:r.id,uuid:r.uuid,user_id:r.user_id,title:r.title,message:r.message,reciever_id:r.reciever_id,created_at:r.created_at,updated_at:r.updated_at};
 return mode==='admin'?{...item,sender,receiver}:{...item,receiver};
}
export async function buyerEnquiryList(req:NextRequest,mode:'admin'|'user'):Promise<Response>{
 const p=req.nextUrl.searchParams;
 const requested=mode==='user'?validId(p.get('user_id')):null;
 if(mode==='user'&&!requested)return reply({error:'Valid user_id is required'},400);
 if(mode==='admin'&&!adminAllowed(req))return reply({message:'Admin API authorization required'},401);
 if(mode==='user'&&!userAllowed(req,requested!))return reply({message:'User authorization required'},401);
 const f=query(req,mode,requested);if(!f)return reply({message:'Invalid filter or pagination'},400);
 const db=localAccountDatabase();if(!db)return reply({message:'Local database unavailable'},503);
 try{
  const [totalRows]=await db.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total ${base}${f.where}`,f.args);
  const [rows]=await db.query<RowDataPacket[]>(`${projection}${base}${f.where} ORDER BY ${f.order} LIMIT ? OFFSET ?`,[...f.args,f.limit,f.offset]);
  const total=Number(totalRows[0]?.total??0);
  return reply({data:rows.map(r=>shaped(r,mode)),filteredRecords:total,totalRecords:total});
 }catch{return reply({message:'Buyer enquiries unavailable'},503);}
}
export async function adminOpenEnquiryDetail(req:NextRequest,raw:string):Promise<Response>{
 if(!adminAllowed(req))return reply({message:'Admin API authorization required'},401);
 const id=validId(raw);if(!id)return reply({message:'Invalid id'},400);
 const db=localAccountDatabase();if(!db)return reply({message:'Local database unavailable'},503);
 try{
  const [rows]=await db.execute<RowDataPacket[]>(`SELECT oe.*,u.fname,u.lname,u.email AS user_email,u.mobile,u.user_company,ui.file AS user_image
   FROM open_enquriys oe LEFT JOIN users u ON u.user_id=oe.user_id
   LEFT JOIN upload_images ui ON ui.upload_image_id=u.file_id
   WHERE oe.open_enquriy_id=? LIMIT 1`,[id]);
  if(!rows.length)return reply({message:'Open Enquiries not found'},404);
  const r=rows[0];const {user_email,user_image,...others}=r;
  return reply({...others,email:user_email??r.email,user_image:user_image??null});
 }catch{return reply({message:'Open enquiry unavailable'},503);}
}
