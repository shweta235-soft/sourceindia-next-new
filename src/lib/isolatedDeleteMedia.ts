import 'server-only';
import type {PoolConnection} from 'mysql2/promise';
import {lstat,realpath} from 'node:fs/promises';
import {basename,dirname,isAbsolute,join,relative,resolve} from 'node:path';
import {MediaChanges,Rejected,rows,write} from '@/lib/isolatedUploadTransaction';
import {productImageReferences} from '@/lib/productImageReferences';

type Area='newsletters'|'interest_category'|'users'|'seo';
const uuid='[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}';
const names:Record<Area,RegExp>={
  newsletters:new RegExp('^'+uuid+'[.](png|jpe?g|gif|webp)$'),
  interest_category:new RegExp('^'+uuid+'[.](png|jpe?g|gif|webp)$'),
  users:/^si183-[a-f0-9]{32}\.(png|jpe?g|webp|pdf|pptx?|mp4)$/,
  seo:/^si190-[a-f0-9]{32}\.(png|jpe?g|webp)$/
};
const unsafe=()=>new Rejected('Media ownership or storage could not be verified.',409);
export async function refuseIf(c:PoolConnection,from:string,args:(number|string)[],reason:string){
  // All table and column fragments come from the fixed resource maps below.
  if((await rows(c,'SELECT 1 FROM '+from+' LIMIT 1 FOR UPDATE',args)).length)throw new Rejected(reason,409);
}
async function ownedPath(area:Area,file:string){
  const name=basename(file);
  if(!names[area].test(name)||file!=='upload/'+area+'/'+name)throw unsafe();
  const root=process.env.SOURCEINDIA_UPLOAD_ROOT??'';
  if(!isAbsolute(root)||basename(root)!=='qa'||!/^si-fresh-media-[A-Za-z0-9]+$/.test(basename(dirname(root))))throw unsafe();
  if(area==='interest_category'&&process.env.SOURCEINDIA_INTEREST_CATEGORIES_QA_STORAGE_ROOT!==root)throw unsafe();
  const dir=area==='newsletters'?resolve(process.cwd(),'qa','newsletters'):join(root,area);
  if(area==='newsletters'&&resolve(process.env.SOURCEINDIA_NEWSLETTERS_QA_STORAGE_ROOT??'')!==dir)throw unsafe();
  const full=join(dir,name);
  try{
    if(relative(full,await realpath(full))!==''||!(await lstat(full)).isFile())throw unsafe();
  }catch{throw unsafe()}
  return full;
}
const shared='Media is referenced elsewhere.';
async function checkPaths(c:PoolConnection,file:string){
  const name=basename(file);
  for(const [table,column] of [['seo_pages','meta_image'],['site_settings','meta_value'],['news_latters','description'],
    ['emails','message'],['tickets','attachment'],['ticket_replies','attachment'],['pli_other_companies','company_logo'],
    ['company_info','company_video_second'],['pages','description'],['products','description']])
    await refuseIf(c,table+' WHERE LOCATE(LOWER(?),LOWER('+column+'))>0',[name],shared);
}
export async function stageSeo(c:PoolConnection,media:MediaChanges,file:string){
  if(!file)return;
  const full=await ownedPath('seo',file);
  await refuseIf(c,'upload_images WHERE LOCATE(LOWER(?),LOWER(file))>0',[basename(file)],shared);
  await checkPaths(c,file);
  await media.stage(full);
}

// The owner is removed or detached inside the same transaction first. Any
// surviving link aborts the transaction and restores all previously staged files.
export async function stageImage(c:PoolConnection,media:MediaChanges,area:Exclude<Area,'seo'>,id:number){
  const [image]=await rows(c,'SELECT file,ref_id FROM upload_images WHERE upload_image_id=? FOR UPDATE',[id]);
  if(!image||Number(image.ref_id)!==0||typeof image.file!=='string')throw unsafe();
  const full=await ownedPath(area,image.file);
  await refuseIf(c,'upload_images WHERE LOCATE(LOWER(?),LOWER(file))>0 AND upload_image_id<>?',[basename(image.file),id],shared);
  for(const [table,column] of productImageReferences)
    await refuseIf(c,table+' WHERE '+column+'=?',[id],shared);
  await refuseIf(c,'products WHERE file_id=?',[id],shared);
  for(const [table,column] of [['products','file_ids'],['news_latters','attachment'],['tickets','attachment'],['ticket_replies','attachment']])
    await refuseIf(c,table+' WHERE '+column+' REGEXP ?',['(^|[^0-9])0*'+id+'([^0-9]|$)'],shared);
  await refuseIf(c,'seo_pages WHERE meta_image=?',[String(id)],shared);
  await checkPaths(c,image.file);
  await media.stage(full);
  if((await write(c,'DELETE FROM upload_images WHERE upload_image_id=?',[id])).affectedRows!==1)throw unsafe();
}
