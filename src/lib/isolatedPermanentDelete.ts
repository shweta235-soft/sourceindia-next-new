import 'server-only';
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {isolatedDeletesEnabled} from '@/lib/isolatedUploadGate';
import {isolatedWrite,MediaChanges,positive,Rejected,reply,rows,write} from '@/lib/isolatedUploadTransaction';
import {refuseIf,stageImage,stageSeo} from '@/lib/isolatedDeleteMedia';

const targets={
  'email-templates':['emails','email_id'],
  'faq-categories':['faqcategories','faqcategory_id'],
  'interest-categories':['interest_categories','interest_category_id'],
  'interest-subcategories':['interest_sub_categories','interest_sub_category_id'],
  'newsletter-circulars':['news_latters','newsletter_id'],
  registrations:['registrations','registration_id'],
  'seo-pages':['seo_pages','seo_page_id'],
  'ticket-categories':['ticket_categories','ticket_category_id'],
  sellers:['users','user_id']
} as const;
type Kind=keyof typeof targets;
const linked='Linked records prevent permanent deletion.';
const missing=()=>new Rejected('Record not found.',404);
const invalid=()=>new Rejected('Invalid deletion request.');
function idOf(value:unknown){
  if(typeof value!=='string'&&typeof value!=='number')throw invalid();
  const id=positive(String(value));
  if(String(id)!==String(value))throw invalid();
  return id;
}
async function batch(req:NextRequest){
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')??''))throw invalid();
  const length=Number(req.headers.get('content-length'));
  if(!Number.isSafeInteger(length)||length<1||length>8192)throw invalid();
  let body:unknown;
  try{body=await req.json()}catch{throw invalid()}
  if(!body||typeof body!=='object'||Object.keys(body).length!==1||!('ids' in body)||!Array.isArray(body.ids)
    ||!body.ids.length||body.ids.length>100)throw invalid();
  const ids=body.ids.map(idOf);
  if(new Set(ids).size!==ids.length)throw invalid();
  return ids.sort((a,b)=>a-b);
}
async function remove(c:PoolConnection,kind:Kind,id:number){
  const [table,key]=targets[kind];
  if((await write(c,'DELETE FROM '+table+' WHERE '+key+'=?',[id])).affectedRows!==1)throw missing();
}
async function checkLinks(c:PoolConnection,id:number,links:readonly (readonly [string,string])[]){
  for(const [table,column] of links)await refuseIf(c,table+' WHERE '+column+'=?',[id],linked);
}
function attachments(raw:unknown){
  if(raw==null||raw==='')return [];
  if(typeof raw!=='string'||!/^\d+(,\d+)*$/.test(raw))throw new Rejected('Malformed attachment list.',409);
  const ids=raw.split(',').map(idOf);
  if(new Set(ids).size!==ids.length)throw new Rejected('Duplicate attachment references.',409);
  return ids;
}
async function newsletter(c:PoolConnection,media:MediaChanges,row:RowDataPacket,imageId?:number){
  const id=Number(row.newsletter_id);
  await checkLinks(c,id,[['news_latter_histories','newsLatter_id'],['registration_histories','newsLatter_id']]);
  const ids=attachments(row.attachment);
  if(imageId!==undefined){
    if(!ids.includes(imageId))throw missing();
    await write(c,'UPDATE news_latters SET attachment=?,updated_at=NOW() WHERE newsletter_id=?',
      [ids.filter(x=>x!==imageId).join(','),id]);
    await stageImage(c,media,'newsletters',imageId);
  }else{
    await remove(c,'newsletter-circulars',id);
    for(const image of ids)await stageImage(c,media,'newsletters',image);
  }
}

const userLinks:[string,string][]=[
  ...['products','enquiries','enquiry_track','open_enquiryemails','open_enquriychats','open_enquriys',
    'buyer_sourcing_interests','plis','review_ratings','seller_categories','seller_mail_histories','seller_messages',
    'tickets','ticket_replies','user_activity','user_messages','news_latter_histories','buyerenquiry'].map(t=>[t,'user_id'] as [string,string]),
  // The legacy registration history has an untyped user_id and no foreign
  // key. Preserve either possible owner when the numeric IDs overlap.
  ['registration_histories','user_id'],
  ['buyerenquiry','reciever_id'],['buyerinterests','buyer_id'],['open_enquriychats','enquiry_user_id'],
  ['open_enquriychats','reply_user_id'],['user_messages','seller_id'],['personal_access_tokens','tokenable_id'],
  ['pli_other_companies','u_id'],['enquiries','company_id']
];
const companyLinks:[string,string][]=[
  ['products','company_id'],['membership_details','company_id'],['review_ratings','company_id'],
  ['enquiries','buyer_company_id'],['enquiries','company_id'],['enquiry_messages','buyer_company_id'],
  ['enquiry_messages','seller_company_id'],['enquiry_track','company_id'],['enquiry_users','company_id'],
  ['user_messages','company_id'],['user_messages','user_company_id'],['seller_mail_histories','company_id']
];
async function seller(c:PoolConnection,media:MediaChanges,user:RowDataPacket){
  if(Number(user.is_seller)!==1)throw missing();
  if(Number(user.is_admin)===1)throw new Rejected('Privileged account cannot be removed.',409);
  const id=Number(user.user_id),companyId=Number(user.company_id??0);
  await checkLinks(c,id,userLinks);
  if(user.email){
    for(const table of ['admins','email_verifies','password_resets','tickets','enquiries','open_enquriys'])
      await refuseIf(c,table+' WHERE email=?',[user.email],linked);
    await refuseIf(c,'seller_mail_histories WHERE mail=?',[user.email],linked);
  }
  const files=[user.file_id,user.company_file_id];
  if(companyId){
    const [company]=await rows(c,'SELECT * FROM company_info WHERE company_id=? FOR UPDATE',[companyId]);
    if(!company||company.company_video_second)throw new Rejected('Company ownership or media requires review.',409);
    await refuseIf(c,'users WHERE company_id=? AND user_id<>?',[companyId,id],linked);
    await checkLinks(c,companyId,companyLinks);
    files.push(company.company_logo,company.sample_file_id,company.company_sample_ppt_file,company.company_video);
  }
  await remove(c,'sellers',id);
  if(companyId&&(await write(c,'DELETE FROM company_info WHERE company_id=?',[companyId])).affectedRows!==1)throw missing();
  for(const file of new Set(files.filter(x=>x!=null&&x!==''&&Number(x)!==0).map(idOf)))
    await stageImage(c,media,'users',file);
}

async function deleteOne(c:PoolConnection,media:MediaChanges,kind:Kind,id:number,imageId?:number){
  const [table,key]=targets[kind];
  const [row]=await rows(c,'SELECT * FROM '+table+' WHERE '+key+'=? FOR UPDATE',[id]);
  if(!row)throw missing();
  switch(kind){
    case 'newsletter-circulars':return newsletter(c,media,row,imageId);
    case 'sellers':return seller(c,media,row);
    case 'faq-categories':await checkLinks(c,id,[['faqs','category']]);break;
    case 'interest-categories':
      await checkLinks(c,id,[['interest_sub_categories','interest_category_id'],['buyerinterests','core_activity_id']]);break;
    case 'interest-subcategories':await checkLinks(c,id,[['buyerinterests','activity_id']]);break;
    case 'ticket-categories':
      // The native ticket completion flow assigns category 1 directly.
      if(id===1)throw new Rejected('Default support category is reserved.',409);
      await checkLinks(c,id,[['tickets','category'],['roles','ticket_category'],['admins','ticket_category']]);break;
    case 'registrations':await checkLinks(c,id,[['registration_histories','user_id']]);break;
    case 'email-templates':{
      // System templates are also addressed by literal IDs in application code.
      // Protect the entire initial fixture range, including gaps.
      const boundary=Number(process.env.SOURCEINDIA_QA_INITIAL_TEMPLATE_MAX);
      if(!Number.isSafeInteger(boundary)||boundary<1||id<=boundary)throw new Rejected('Reserved email template.',409);
      await checkLinks(c,id,[['seller_mail_histories','email_id'],['seller_mail_histories','mail_template_id']]);break;
    }
    case 'seo-pages':break;
  }
  await remove(c,kind,id);
  if(kind==='interest-categories'&&Number(row.file_id)>0)await stageImage(c,media,'interest_category',idOf(row.file_id));
  if(kind==='seo-pages'&&row.meta_image)await stageSeo(c,media,row.meta_image);
}

export function permanentDelete(req:NextRequest,kind:Kind,rawId:string|number|null,image?:string){
  if(!isolatedDeletesEnabled()||req.method!=='DELETE'||req.headers.get('x-sourceindia-confirm-delete')!=='permanent')
    return reply({message:'Permanent deletion is disabled.'},403);
  return isolatedWrite(req,async(c,media)=>{
    const admin=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
    const allowed=await rows(c,`SELECT a.admin_id FROM admins a JOIN roles r ON r.role_id=a.role
      WHERE a.admin_id=? AND a.status=1 AND r.status=1 AND r.is_delete=0 AND LOWER(r.name)='admin' LOCK IN SHARE MODE`,[Number(admin?.id??0)]);
    if(!allowed.length)throw new Rejected('Active administrator role required.',403);
    if(rawId===null&&!['interest-subcategories','ticket-categories'].includes(kind))throw invalid();
    if(rawId!==null&&(Number(req.headers.get('content-length')??0)!==0||req.headers.has('transfer-encoding')||await req.text()!==''))throw invalid();
    const ids=rawId===null?await batch(req):[idOf(rawId)];
    const imageId=image===undefined?undefined:idOf(image);
    for(const id of ids)await deleteOne(c,media,kind,id,imageId);
    return reply({message:'Deleted successfully.',deleted:ids.length,ids,...(imageId===undefined?{}:{imageId})});
  });
}
