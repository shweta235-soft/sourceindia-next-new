/** BULK181: exact enquiry-number/detail and DESC-list navigation semantics.
 * Explicit SQL column selections; no mutating GET requests.
 */
import 'server-only';
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

type Action='detail'|'next'|'previous';
type Row=RowDataPacket;
const response=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const safeName=(s:string)=>s.length>0&&s.length<=100&&!/[\u0000-\u001f]/.test(s);
const clean=(r:Row):Record<string,unknown>=>{const o:Record<string,unknown>={};for(const [k,v] of Object.entries(r))if(k!=='constructor')o[k]=v;return o;};
async function fetchRows(sql:string,params:(string|number)[]=[]):Promise<Row[]>{const db=localAccountDatabase();if(!db)throw new Error('LOCAL_DB_NOT_CONFIGURED');const [r]=await db.execute<Row[]>(sql,params);return r;}
const eFields=`e.enquiry_id AS id,e.uuid,e.enquiry_number,e.type,e.company_id,e.user_id,e.buyer_company_id,e.quantity,e.description,e.category,e.sub_category,e.category_name,e.sub_category_name,e.status,e.is_delete,e.name,e.email,e.phone,e.company,e.is_approve,e.created_at,e.updated_at`;
async function navigate(num:string,dir:'next'|'previous'):Promise<Response>{
 const [current]=await fetchRows('SELECT enquiry_id AS id FROM enquiries WHERE enquiry_number=? LIMIT 1',[num]);
 if(!current)return response(dir==='next'?{next:null}:{prev:null});
 const op=dir==='next'?'<':'>',order=dir==='next'?'DESC':'ASC';
 const [neighbor]=await fetchRows(`SELECT enquiry_number FROM enquiries WHERE is_approve=0 AND is_delete=0 AND enquiry_id ${op} ? ORDER BY enquiry_id ${order} LIMIT 1`,[Number(current.id)]);
 return response(dir==='next'?{next:neighbor?.enquiry_number??null}:{prev:neighbor?.enquiry_number??null});
}
function person(row:Row,alias:'f'|'t'){
 if(row[alias+'_id']==null)return null;
 const company=row[alias+'_c_id']==null?null:{organization_name:row[alias+'_org']??null,...(alias==='f'?{organization_slug:row.f_slug??null,CoreActivity:row.f_core_name==null?null:{name:row.f_core_name},Activity:row.f_activity_name==null?null:{name:row.f_activity_name}}:{})};
 return {id:row[alias+'_id'],email:row[alias+'_email'],mobile:row[alias+'_mobile'],company_id:row[alias+'_company_id'],fname:row[alias+'_fname'],lname:row[alias+'_lname'],company_info:company};
}
function product(row:Row|null){if(!row||row.p_id==null)return null;return {id:row.p_id,title:row.p_title,slug:row.p_slug,description:row.p_description,user_id:row.p_user_id,category:row.p_category,sub_category:row.p_subcategory,Categories:row.p_category_id==null?null:{id:row.p_category_id,name:row.p_category_name},SubCategories:row.p_sub_id==null?null:{id:row.p_sub_id,name:row.p_sub_name},company_info:row.p_company_id==null?null:{id:row.p_company_id,organization_name:row.p_org}};}
async function detail(number:string):Promise<Response>{
 const rows=await fetchRows(`SELECT ${eFields},
 fu.user_id AS f_id,fu.email AS f_email,fu.mobile AS f_mobile,fu.company_id AS f_company_id,fu.fname AS f_fname,fu.lname AS f_lname,
 fc.company_id AS f_c_id,fc.organization_name AS f_org,fc.organization_slug AS f_slug,ca.name AS f_core_name,a.name AS f_activity_name,
 tu.user_id AS t_id,tu.email AS t_email,tu.mobile AS t_mobile,tu.company_id AS t_company_id,tu.fname AS t_fname,tu.lname AS t_lname,
 tc.company_id AS t_c_id,tc.organization_name AS t_org
 FROM enquiries e LEFT JOIN users fu ON fu.user_id=e.user_id
 LEFT JOIN company_info fc ON fc.company_id=fu.company_id LEFT JOIN core_activities ca ON ca.core_activity_id=CAST(fc.core_activity AS UNSIGNED)
 LEFT JOIN activities a ON a.activity_id=CAST(fc.activity AS UNSIGNED)
 LEFT JOIN users tu ON tu.user_id=e.company_id LEFT JOIN company_info tc ON tc.company_id=tu.company_id
 WHERE e.enquiry_number=? ORDER BY e.enquiry_id LIMIT 1`,[number]);
 if(!rows.length)return response({message:'Enquiry not found'},404);
 const row=rows[0],from=person(row,'f'),to=person(row,'t');
 const children=await fetchRows(`SELECT eu.enquiry_user_id AS id,eu.uuid,eu.product_name,eu.product_id,eu.company_id,eu.enquiry_status,eu.is_delete,eu.created_at,eu.updated_at,
 p.product_id AS p_id,p.title AS p_title,p.slug AS p_slug,p.description AS p_description,p.user_id AS p_user_id,p.category AS p_category,p.sub_category AS p_subcategory,
 c.category_id AS p_category_id,c.name AS p_category_name,s.sub_category_id AS p_sub_id,s.name AS p_sub_name,
 pc.company_id AS p_company_id,pc.organization_name AS p_org
 FROM enquiry_users eu LEFT JOIN products p ON p.product_id=eu.product_id
 LEFT JOIN categories c ON c.category_id=p.category LEFT JOIN sub_categories s ON s.sub_category_id=p.sub_category
 LEFT JOIN company_info pc ON pc.company_id=p.company_id WHERE eu.enquiry_id=? ORDER BY eu.enquiry_user_id`,[Number(row.id)]);
 const eu=children[0],prod=eu?product(eu):null;
 const childRows=children.map(c=>{const o=clean(c);for(const k of Object.keys(o))if(k.startsWith('p_'))delete o[k];return {...o,Products:product(c)};});
 const seller=eu?.company_id?await fetchRows('SELECT user_id FROM users WHERE company_id=? ORDER BY user_id LIMIT 1',[Number(row.company_id)]):[];
 let catNames='',subNames='';
 if(seller.length){
  const [cats,subs]=await Promise.all([
   fetchRows('SELECT DISTINCT c.name FROM seller_categories sc JOIN categories c ON c.category_id=sc.category_id WHERE sc.user_id=? ORDER BY c.category_id',[Number(seller[0].user_id)]),
   fetchRows('SELECT DISTINCT s.name FROM seller_categories sc JOIN sub_categories s ON s.sub_category_id=sc.subcategory_id WHERE sc.user_id=? ORDER BY s.sub_category_id',[Number(seller[0].user_id)])
  ]);
  catNames=cats.map(x=>String(x.name)).join(', ');subNames=subs.map(x=>String(x.name)).join(', ');
 }
 const item=clean(row);for(const k of Object.keys(item))if(/^[ft]_(?:id|email|mobile|company_id|fname|lname|c_id|org|slug|core_name|activity_name)$/.test(k))delete item[k];
 const full=(p:ReturnType<typeof person>)=>p?`${p.fname??''} ${p.lname??''}`.trim():null;
 return response({...item,from_user:from,to_user:to,enquiry_users:childRows,
  from_full_name:full(from),from_email:from?.email??null,from_mobile:from?.mobile??null,from_company_id:from?.company_id??null,
  from_organization_name:from?.company_info?.organization_name??null,from_organization_slug:row.f_slug??null,
  from_core_activity_name:row.f_core_name??null,from_activity_name:row.f_activity_name??null,
  to_full_name:full(to),to_email:to?.email??null,to_mobile:to?.mobile??null,to_company_id:to?.company_id??null,
  to_organization_name:to?.company_info?.organization_name??null,
  to_organization_slug:null,to_core_activity_name:null,to_activity_name:null,
  enquiry_product:eu?.product_name??null,enquiryUser:childRows[0]??null,product_details:prod,
  seller_category_names:catNames,seller_subcategory_names:subNames,product_source:prod?'from_findByPk':'not_found'});
}
export async function bulk181Read(req:NextRequest,number:string,action:Action):Promise<Response>{
 if(!safeName(number))return response({message:'Invalid enquiry number'},400);
 try{return action==='detail'?await detail(number):await navigate(number,action);}
 catch(error){if(error instanceof Error&&error.message==='LOCAL_DB_NOT_CONFIGURED')return response({error:'Local database not configured'},503);console.error('BULK181 enquiry read failed',error);return response({error:'Server Error'},500);}
}
