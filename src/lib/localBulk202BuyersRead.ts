/** BULK202: admin-only native Buyers list and detail reads.
 * Legacy contract: buyerController.getAllBuyer/getBuyerById.
 * Intentionally omits password, real_password, remember_token, otp and email_token.
 * List is complete up to an explicit safety ceiling; never silently truncate.
 * No database mutations, legacy bridge, or external network calls.
 */
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {adminSessionCookie, readAdminSession} from '@/lib/adminSession';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const respond=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const fail=(status:number,message:string)=>respond({message},status);
const positiveId=(raw:unknown)=>typeof raw==='string'&&/^[1-9]\d{0,14}$/.test(raw)&&Number.isSafeInteger(Number(raw))?Number(raw):null;
function isAdmin(req:NextRequest):boolean{
 const s=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
 return Boolean(s&&positiveId(String(s.id))!==null);
}
function validNoQuery(req:NextRequest):boolean{return new URL(req.url).searchParams.size===0;}

// Explicit allowlist: the original Sequelize User model also selects credentials.
// Those must never be sent to browsers, including authenticated admin views.
const userFields=`u.user_id AS id,u.company_id,u.fname,u.lname,u.email,u.mobile,
 u.alternate_number,u.country_code,u.step,u.mode,u.country,u.state,u.city,
 u.address,u.zipcode,u.is_seller,u.membership_plan_id,u.plan_price,u.file_id,
 u.company_file_id,u.status,u.payment_status,u.is_approve,u.approve_date,
 u.is_email_verify,u.is_complete,u.featured_company,u.user_company,
 u.is_intrest,u.step_decline,u.is_new,u.step_prograss,u.website,u.products,
 u.request_admin,u.is_delete,u.is_mail_test,u.is_admin,u.aal_test_mail,
 u.is_trading,u.walkin_buyer,u.is_walkin_new,u.member_role,u.is_profile,
 u.is_company,u.is_product,u.elcina_member,u.created_at,u.updated_at`;
const joins=` FROM users u
 LEFT JOIN company_info c ON c.company_id=u.company_id
 LEFT JOIN countries co ON co.country_id=CAST(u.country AS UNSIGNED)
 LEFT JOIN states st ON st.state_id=CAST(u.state AS UNSIGNED)
 LEFT JOIN cities ct ON ct.city_id=CAST(u.city AS UNSIGNED)
 LEFT JOIN upload_images f ON f.upload_image_id=u.file_id
 LEFT JOIN upload_images cf ON cf.upload_image_id=u.company_file_id`;
const resolved=`co.name AS country_name,st.name AS state_name,ct.name AS city_name,
 f.file AS file_name,cf.file AS company_file_name`;

// Original GET /buyers/ has no query filters, returns all is_seller=0 in id ASC.
// Stream from a consistent READ ONLY transaction and fail explicitly if the
// result cannot be served safely. The old fixed cap silently lost buyers.
const pageSize=500;
const maxRows=25000;
export async function bulk202ReadList(req:NextRequest):Promise<Response>{
 if(!isAdmin(req))return fail(401,'Admin session required.');
 if(!validNoQuery(req))return fail(400,'Invalid query.');
 const pool=localAccountDatabase();if(!pool)return fail(503,'Local database not configured.');
 const conn=await pool.getConnection().catch(()=>null);if(!conn)return fail(503,'Buyer data unavailable.');
 let inTransaction=false;
 try{
  await conn.query('START TRANSACTION READ ONLY');inTransaction=true;
  const [count]=await conn.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM users WHERE is_seller=0');
  const n=Number(count[0]?.n);
  if(!Number.isSafeInteger(n)||n<0)throw new Error('Invalid buyer count');
  if(n>maxRows){await conn.rollback();inTransaction=false;return fail(413,'Buyer list exceeds safe response limit; use /v2/api/buyers/server-side.');}
  const all:Record<string,unknown>[]=[];
  for(let offset=0;offset<n;offset+=pageSize){
   const [batch]=await conn.query<RowDataPacket[]>(`SELECT ${userFields},
    c.organization_name,c.organization_slug,c.user_category,c.designation,
    mp.name AS membership_plan_name,${resolved}${joins}
    LEFT JOIN membership_plans mp ON mp.membership_plan_id=CAST(c.membership_plan AS UNSIGNED)
    WHERE u.is_seller=0 ORDER BY u.user_id ASC LIMIT ? OFFSET ?`,[Math.min(pageSize,n-offset),offset]);
   if(batch.length===0)throw new Error('Unexpected list truncation');
   for(const row of batch){
    all.push({
     ...row,
     full_name:`${row.fname??''} ${row.lname??''}`.trim(),
     user_company:row.organization_name??row.user_company??null,
     company_slug:row.organization_slug??null,
     country_name:row.country_name??'NA',state_name:row.state_name??'NA',city_name:row.city_name??'NA',
     getStatus:Number(row.status)===1?'Active':'Inactive',
     getApproved:Number(row.is_approve)===1?'Approved':'Not Approved',
     company_name:row.organization_name??null,
     membership_plan_name:row.membership_plan_name??'NA'
    });
   }
  }
  if(all.length!==n)throw new Error('Buyer count changed inside snapshot');
  await conn.commit();inTransaction=false;
  return respond(all);
 }catch{
  if(inTransaction){try{await conn.rollback();}catch{}}
  return fail(503,'Buyer data unavailable.');
 }finally{conn.release();}
}

// Original detail uses User.findByPk (it does not add is_seller=0),
// then merges the linked CompanyInfo attributes and resolved image names.
// We preserve existing consumer-facing user id, and explicitly namespace
// company fields that would collide with user fields.
export async function bulk202ReadDetail(req:NextRequest,rawId:string):Promise<Response>{
 if(!isAdmin(req))return fail(401,'Admin session required.');
 const buyerId=positiveId(rawId);if(buyerId===null)return fail(400,'Invalid buyer ID.');
 if(!validNoQuery(req))return fail(400,'Invalid query.');
 const pool=localAccountDatabase();if(!pool)return fail(503,'Local database not configured.');
 try{
  const [rows]=await pool.query<RowDataPacket[]>(`SELECT ${userFields},
   c.company_id AS company_record_id,c.uuid AS company_uuid,
   c.organization_name,c.organization_slug,c.postcode,c.role AS company_role,
   c.user_type,c.membership_plan,c.brief_company,c.core_activity,c.activity,
   c.nature_business,c.designation,c.type AS company_type,c.company_location,
   c.contact_person,c.company_phone,c.company_website,c.company_email,
   c.company_logo,c.is_verified,c.is_star_seller,c.company_meta_title,
   c.sample_file_id,c.organizations_product_description,
   c.organization_quality_certification,c.company_sample_ppt_file,
   c.company_video,c.company_video_second,c.is_company AS company_is_company,
   c.is_pli,c.user_category,c.created_at AS company_created_at,
   c.updated_at AS company_updated_at,${resolved},
   ca.name AS coreactivity_name,a.name AS activity_name,
   mp.name AS plan_name${joins}
   LEFT JOIN core_activities ca ON ca.core_activity_id=CAST(c.core_activity AS UNSIGNED)
   LEFT JOIN activities a ON a.activity_id=CAST(c.activity AS UNSIGNED)
   LEFT JOIN membership_plans mp ON mp.membership_plan_id=CAST(c.membership_plan AS UNSIGNED)
   WHERE u.user_id=? LIMIT 1`,[buyerId]);
  if(rows.length===0)return fail(404,'Buyer not found');
  const row=rows[0];
  return respond({
   ...row,
   full_name:`${row.fname??''} ${row.lname??''}`.trim(),
   user_company:row.organization_name??row.user_company??null,
   company_slug:row.organization_slug??null,
   file_name:row.file_name??null,company_file_name:row.company_file_name??null,
   country_name:row.country_name??null,state_name:row.state_name??null,city_name:row.city_name??null,
   coreactivity_name:row.coreactivity_name??null,activity_name:row.activity_name??null,
   plan_name:row.plan_name??null,
   company_name:row.organization_name??null
  });
 }catch{return fail(503,'Buyer data unavailable.');}
}
