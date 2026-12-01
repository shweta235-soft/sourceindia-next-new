/** BULK180: Seven native, read-only Express enquiry endpoints.
 * SQL values are bound; sort identifiers are source-code allowlisted.
 * Legacy responses are reproduced except credential/token fields are never exposed.
 */
import 'server-only';
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

type Action='by-enquiry'|'awarded'|'accept'|'messages'|'all-leads'|'shortlisted'|'chart';
type Bind=string|number|null;
type Row=RowDataPacket;
const respond=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const positive=(raw:string|null):number|null=>raw!==null&&/^[1-9][0-9]{0,14}$/.test(raw)&&Number.isSafeInteger(Number(raw))?Number(raw):null;
const integer=(raw:string|null,def:number,max:number)=>raw===null?def:(/^[1-9][0-9]{0,7}$/.test(raw)&&Number(raw)<=max?Number(raw):null);
const clean=(row:Row):Record<string,any>=>{const result:Record<string,any>={};for(const [k,v] of Object.entries(row)){if(k!=='constructor')result[k]=v;}return result;};
const like=(s:string)=>'%'+s.replace(/[\\%_]/g,'\\$&')+'%';
async function query(sql:string,bindings:Bind[]=[]):Promise<Row[]>{const db=localAccountDatabase();if(!db)throw new Error('LOCAL_DB_NOT_CONFIGURED');const [rows]=await db.execute<Row[]>(sql,bindings);return rows;}
async function count(sql:string,bind:Bind[]=[]):Promise<number>{const rows=await query(sql,bind);return Number(rows[0]?.total??0);}
const enquirySelect=`e.enquiry_id AS id,e.uuid,e.enquiry_number,e.type,e.company_id,e.user_id,e.buyer_company_id,e.quantity,e.description,e.category,e.sub_category,e.category_name,e.sub_category_name,e.status,e.is_delete,e.name,e.email,e.phone,e.company,e.is_approve,e.created_at,e.updated_at`;
const joins=` LEFT JOIN users fu ON fu.user_id=e.user_id LEFT JOIN company_info fc ON fc.company_id=fu.company_id LEFT JOIN users tu ON tu.user_id=e.company_id LEFT JOIN company_info tc ON tc.company_id=tu.company_id`;
const userFields=`,fu.user_id AS fu_id,fu.fname AS fu_fname,fu.lname AS fu_lname,fu.email AS fu_email,fu.company_id AS fu_company_id,fc.organization_name AS fu_org,fc.organization_slug AS fu_slug,tu.user_id AS tu_id,tu.fname AS tu_fname,tu.lname AS tu_lname,tu.email AS tu_email,tu.company_id AS tu_company_id,tc.organization_name AS tu_org,tc.organization_slug AS tu_slug`;
const sellerCats=`(SELECT GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ') FROM users su JOIN seller_categories sc ON sc.user_id=su.user_id JOIN categories c ON c.category_id=sc.category_id WHERE su.company_id=e.company_id) AS seller_category_names,(SELECT GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ', ') FROM users su JOIN seller_categories sc ON sc.user_id=su.user_id JOIN sub_categories s ON s.sub_category_id=sc.subcategory_id WHERE su.company_id=e.company_id) AS seller_subcategory_names`;
function userFrom(row:Row,prefix:'fu'|'tu'){
 const id=row[prefix+'_id'];if(id==null)return null;
 const org=row[prefix+'_org'],companyId=row[prefix+'_company_id'];
 return {id,fname:row[prefix+'_fname'],lname:row[prefix+'_lname'],email:row[prefix+'_email'],full_name:`${row[prefix+'_fname']??''} ${row[prefix+'_lname']??''}`,company_info:org==null?null:{organization_name:org,organization_slug:row[prefix+'_slug']}};
}
function enquiryFrom(row:Row){const item=clean(row);
 for(const k of Object.keys(item))if(/^(fu|tu)_(id|fname|lname|email|company_id|org|slug)$/.test(k)||k.startsWith('seller_'))delete item[k];
 return {...item,from_user:userFrom(row,'fu'),to_user:userFrom(row,'tu'),category_name:row.seller_category_names??'',sub_category_name:row.seller_subcategory_names??''};
}
async function byEnquiry(req:NextRequest):Promise<Response>{
 const sp=new URL(req.url).searchParams;
 if(!sp.get('user_id'))return respond({error:'user_id is required'},400);
 const uid=positive(sp.get('user_id'));if(uid===null)return respond({error:'Invalid user_id'},400);
 const all=sp.get('all')==='true',page=integer(sp.get('page'),1,1_000_000),limit=integer(sp.get('limit'),10,100);
 if(page===null||limit===null)return respond({error:'Invalid pagination'},400);
 const rawSearch=(sp.get('search')??'').trim();if(rawSearch.length>200)return respond({error:'Search too long'},400);
 const filters=['e.user_id=?','e.is_delete=0'],args:Bind[]=[uid];
 if(rawSearch){filters.push(`(e.enquiry_number LIKE ? OR e.category_name LIKE ? OR CONCAT_WS(' ',fu.fname,fu.lname) LIKE ?)`);args.push(like(rawSearch),like(rawSearch),like(rawSearch));}
 const where=' WHERE '+filters.join(' AND ');
 const allowedSort:Record<string,string>={id:'e.created_at',created_at:'e.created_at',updated_at:'e.updated_at',enquiry_number:'e.enquiry_number',category_name:'e.category_name',quantity:'e.quantity',status:'e.status',enquiry_product:'first_eu.product_name'};
 const sortBy=sp.get('sortBy')??'id',sort=sp.get('sort')?.toUpperCase()==='ASC'?'ASC':'DESC';
 const order=allowedSort[sortBy]??'e.created_at',direction=sortBy==='id'?'DESC':sort;
 const firstChild=` INNER JOIN enquiry_users first_eu ON first_eu.enquiry_user_id=(SELECT MIN(x.enquiry_user_id) FROM enquiry_users x WHERE x.enquiry_id=e.enquiry_id)`;
 const counter=await count(`SELECT COUNT(*) AS total FROM enquiries e INNER JOIN enquiry_users eu ON eu.enquiry_id=e.enquiry_id${joins}${where}`,args);
 const pagination=all?'':' LIMIT ? OFFSET ?';const binds=all?args:[...args,limit,(page-1)*limit];
 const rows=await query(`SELECT ${enquirySelect}${userFields},${sellerCats} FROM enquiries e${firstChild}${joins}${where} ORDER BY ${order} ${direction},e.enquiry_id DESC${pagination}`,binds);
 const data:Record<string,any>[]=rows.map(enquiryFrom);
 if(rows.length){
  const ids=rows.map(r=>Number(r.id));
  const children=await query(`SELECT eu.enquiry_id,eu.enquiry_user_id AS id,eu.uuid,eu.company_id,eu.product_id,eu.product_name,eu.enquiry_status,eu.is_delete,eu.created_at,eu.updated_at FROM enquiry_users eu WHERE eu.enquiry_id IN (${ids.map(()=>'?').join(',')}) ORDER BY eu.enquiry_user_id`,ids);
  const map=new Map<number,Record<string,unknown>[]>();
  for(const child of children){const id=Number(child.enquiry_id),obj=clean(child);delete obj.enquiry_id;if(!map.has(id))map.set(id,[]);map.get(id)!.push(obj);}
  data.forEach((d,i)=>{d.enquiry_users=map.get(ids[i])??[];});
 }
 return respond({data,filteredRecords:counter,totalRecords:counter,isAll:all});
}
async function companyEnquiryRows(req:NextRequest,mode:'awarded'|'accept'|'shortlisted'):Promise<Response>{
 const enqRaw=new URL(req.url).searchParams.get('enq_id');
 if(!enqRaw)return respond({success:0,message:'enq_id is required'},400);
 const enqId=positive(enqRaw);if(enqId===null)return respond({success:0,message:'Invalid enq_id'},400);
 const filter=mode==='accept'?' AND eu.enquiry_status IN (1,3)':mode==='shortlisted'?' AND eu.enquiry_status=1':'';
 const rows=await query(`SELECT eu.enquiry_user_id AS id,eu.company_id,eu.enquiry_id,eu.enquiry_status,ci.organization_name FROM enquiry_users eu LEFT JOIN company_info ci ON ci.company_id=eu.company_id WHERE eu.enquiry_id=? AND eu.is_delete=0${filter} ORDER BY eu.enquiry_user_id ASC`,[enqId]);
 const total=rows.length;if(!total)return respond({success:1,count:0,data:[],message:mode==='awarded'?'No Enquiry Awarded.':mode==='accept'?'No Enquiry Found.':'No shortlisted enquiries found.'});
 if(mode==='awarded')return respond({success:1,count:total,data:rows.map((r,i)=>({sno:i+1,company_name:r.organization_name||'-',enquiry_status:r.enquiry_status}))});
 if(mode==='shortlisted')return respond({success:1,count:total,data:rows.map((r,i)=>({sno:i+1,name:r.organization_name||'-'}))});
 const [main]=await query('SELECT status FROM enquiries WHERE enquiry_id=? LIMIT 1',[enqId]);
 // Original getAcceptEnquiries reads mainenquiry.status when rows exist.
 if(!main)return respond({success:0,message:'Enquiry not found'},404);
 return respond({success:1,count:total,data:rows.map((r,i)=>{
  const status=Number(r.enquiry_status)===1?'Open':Number(r.enquiry_status)===2||Number(r.enquiry_status)===3?'Closed':'Pending';
  const color=status==='Open'?'success':status==='Closed'?'danger':'warning';
  const statusHTML=`<div className="badge rounded-pill text-${color} bg-light-${color} p-2 px-3" style="font-size:10px;">${status}</div>`;
  return {sno:i+1,name:r.organization_name||'-',status:statusHTML,shortlist:''};
 })});
}
const personCols=`u.user_id AS id,u.company_id,u.fname,u.lname,u.email,u.mobile,u.country,u.state,u.city,u.address,u.zipcode,u.file_id,u.is_seller,u.status,u.is_approve,u.created_at,u.updated_at,ci.company_id AS c_id,ci.organization_name AS c_org,ci.organization_slug AS c_slug,ci.company_logo AS c_logo,ci.company_location AS c_location,ci.company_phone AS c_phone,ci.company_email AS c_email,img.upload_image_id AS logo_id,img.file AS logo_file`;
function person(r:Row|null):Record<string,unknown>|null{if(!r)return null;
 const result:Record<string,unknown>={id:r.id,company_id:r.company_id,fname:r.fname,lname:r.lname,email:r.email,mobile:r.mobile,country:r.country,state:r.state,city:r.city,address:r.address,zipcode:r.zipcode,file_id:r.file_id,is_seller:r.is_seller,status:r.status,is_approve:r.is_approve,created_at:r.created_at,updated_at:r.updated_at};
 const logo=r.logo_id==null?null:{id:r.logo_id,file:r.logo_file};
 result.company_info=r.c_id==null?null:{id:r.c_id,organization_name:r.c_org,organization_slug:r.c_slug,company_logo:r.c_logo,company_location:r.c_location,company_phone:r.c_phone,company_email:r.c_email,companyLogo:logo};
 return result;
}
async function personById(id:number|null):Promise<Record<string,unknown>|null>{if(id==null)return null;const [r]=await query(`SELECT ${personCols} FROM users u LEFT JOIN company_info ci ON ci.company_id=u.company_id LEFT JOIN upload_images img ON img.upload_image_id=ci.company_logo WHERE u.user_id=? LIMIT 1`,[id]);return person(r??null);}
async function messages(req:NextRequest):Promise<Response>{
 const raw=new URL(req.url).searchParams.get('enq_id');if(!raw)return respond({success:false,message:'enq_id is required'},400);
 const id=positive(raw);if(id===null)return respond({success:false,message:'Invalid enq_id'},400);
 const [enq]=await query(`SELECT ${enquirySelect} FROM enquiries e WHERE e.enquiry_id=? LIMIT 1`,[id]);
 if(!enq)return respond({success:false,message:'Enquiry not found'},404);
 const from=await personById(enq.user_id==null?null:Number(enq.user_id));
 const to=await personById(enq.company_id==null?null:Number(enq.company_id));
 const user=from;
 const sql=`SELECT um.*,em.enquiry_message_id AS mid,ui.file AS user_file,si.file AS seller_file,mid_u.fname AS user_fname,mid_u.lname AS user_lname,seller.fname AS seller_fname,seller.lname AS seller_lname FROM user_messages um LEFT JOIN enquiry_messages em ON um.message_id=em.enquiry_message_id LEFT JOIN users mid_u ON um.user_id=mid_u.user_id LEFT JOIN users seller ON um.company_id=seller.company_id LEFT JOIN upload_images ui ON mid_u.file_id=ui.upload_image_id LEFT JOIN upload_images si ON seller.file_id=si.upload_image_id WHERE um.is_delete=0 AND em.enquiry_id=? ORDER BY um.updated_at ASC`;
 const data=await query(sql,[id]);
 return respond({success:true,data:data.map(clean),user,enquiry:{...clean(enq),from_user:from,to_user:to}});
}
async function allLeads(req:NextRequest):Promise<Response>{
 const sp=new URL(req.url).searchParams,company=sp.get('companyId');
 if(!company)return respond({success:false,error:'companyId is required'},400);
 const companyId=positive(company);if(companyId===null)return respond({success:false,error:'Invalid companyId'},400);
 const field=sp.get('is_type')==='myenquiry'?'em.buyer_company_id':'em.seller_company_id';
 const sql=`SELECT em.*,e.enquiry_number,ci.organization_name,ci.company_location,cib.organization_name AS org_name,cib.company_location AS com_location,s.fname,s.lname,uimg.file,logo.file AS company_logo,blogo.file AS company_logo_new FROM enquiry_messages em LEFT JOIN enquiries e ON em.enquiry_id=e.enquiry_id LEFT JOIN company_info ci ON em.seller_company_id=ci.company_id LEFT JOIN company_info cib ON em.buyer_company_id=cib.company_id LEFT JOIN users s ON em.seller_company_id=s.company_id LEFT JOIN upload_images uimg ON s.file_id=uimg.upload_image_id LEFT JOIN upload_images logo ON ci.company_logo=logo.upload_image_id LEFT JOIN upload_images blogo ON cib.company_logo=blogo.upload_image_id WHERE e.is_delete=0 AND ${field}=? ORDER BY em.enquiry_message_id DESC`;
 const rows=await query(sql,[companyId]);return respond({success:true,data:rows.map(clean)});
}
function parseDate(date:string|null):Date|null{
 if(!date||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date))return null;
 const d=new Date(date+'T00:00:00');return !Number.isNaN(d.getTime())&&d.getFullYear()===Number(date.slice(0,4))&&d.getMonth()+1===Number(date.slice(5,7))&&d.getDate()===Number(date.slice(8,10))?d:null;
}
const toYmd=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
async function chart(req:NextRequest):Promise<Response>{
 const sp=new URL(req.url).searchParams,from=sp.get('startDate'),to=sp.get('endDate');
 if(from!==null&&parseDate(from)===null||to!==null&&parseDate(to)===null)return respond({error:'Invalid date format (YYYY-MM-DD)'},400);
 const [first]=await query('SELECT created_at FROM enquiries WHERE is_delete=0 ORDER BY created_at ASC LIMIT 1');
 const start=from?parseDate(from)!:first?.created_at?new Date(first.created_at):new Date();
 if(!from&&!first)start.setFullYear(start.getFullYear()-1);
 const end=to?parseDate(to)!:new Date();
 start.setHours(0,0,0,0);end.setHours(23,59,59,999);
 const diff=Math.round((end.getTime()-start.getTime())/86_400_000);
 if(diff<0||diff>15000)return respond({error:'Invalid date range'},400);
 const rows=await query(`SELECT DATE(created_at) AS date,SUM(CASE WHEN is_approve=1 THEN 1 ELSE 0 END) AS approved,SUM(CASE WHEN is_approve=0 THEN 1 ELSE 0 END) AS notApproved FROM enquiries WHERE is_delete=0 AND created_at BETWEEN ? AND ? GROUP BY DATE(created_at) ORDER BY DATE(created_at) ASC`,[toYmd(start)+' 00:00:00',toYmd(end)+' 23:59:59']);
 const values=new Map<string,{Approved:number;NotApproved:number}>();
 for(const r of rows){const date=r.date instanceof Date?toYmd(r.date):String(r.date).slice(0,10);values.set(date,{Approved:Number(r.approved??0),NotApproved:Number(r.notApproved??0)});}
 const data:Record<string,unknown>[]=[];for(const cursor=new Date(start);cursor<=end;cursor.setDate(cursor.getDate()+1)){
  const date=toYmd(cursor),v=values.get(date)??{Approved:0,NotApproved:0};data.push({date,Approved:v.Approved,NotApproved:v.NotApproved,Total:v.Approved+v.NotApproved});
 }
 return respond(data);
}
export async function bulk180Read(req:NextRequest,action:Action):Promise<Response>{
 if(!localAccountDatabase())return respond({error:'Local database not configured'},503);
 try{
  switch(action){case 'by-enquiry':return await byEnquiry(req);case 'awarded':case 'accept':case 'shortlisted':return await companyEnquiryRows(req,action);case 'messages':return await messages(req);case 'all-leads':return await allLeads(req);case 'chart':return await chart(req);}
 }catch(err){console.error('BULK180 read failed',err);return respond({error:'Server Error'},500);}
}
