import 'server-only';
import type {NextRequest} from 'next/server';
import type {PoolConnection,RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {randomUUID,timingSafeEqual} from 'node:crypto';
import {lstat,mkdir,open,realpath,rename,unlink} from 'node:fs/promises';
import {join,resolve,relative} from 'node:path';
import {adminSessionCookie,readAdminSession} from '@/lib/adminSession';
import {adminFaqSameOrigin} from '@/lib/localAdminFaqAuth';
import {localAccountDatabase} from '@/lib/localAccountDatabase';
import {isolatedUploadsEnabled} from '@/lib/isolatedUploadGate';

export const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export class Rejected extends Error{
  constructor(message:string,readonly status=400){super(message)}
}
export function positive(value:unknown){
  if(typeof value!=='string'||!/^\d{1,10}$/.test(value)||Number(value)<1||Number(value)>2147483647)throw new Rejected('Invalid identifier.');
  return Number(value);
}
export async function rows(c:PoolConnection,sql:string,args:(number|string)[]=[]){
  return (await c.execute<RowDataPacket[]>(sql,args))[0];
}
export async function write(c:PoolConnection,sql:string,args:(number|string)[]){
  return (await c.execute<ResultSetHeader>(sql,args))[0];
}

// Accept only the copied app's own directories. Check every component before
// descending so a junction cannot redirect a write or a staged deletion.
export async function folder(...parts:string[]){
  let current=await realpath(process.cwd());
  for(const part of parts){
    const next=join(current,part);
    try{await mkdir(next)}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e}
    if(!(await lstat(next)).isDirectory()||relative(next,await realpath(next))!=='')throw new Rejected('Unsafe storage path.',409);
    current=next;
  }
  return current;
}

export async function multipart(req:NextRequest,allowed:string[],fileKey:string,maxFiles:number,maxBytes:number){
  if(!/^multipart\/form-data\s*;/i.test(req.headers.get('content-type')??''))throw new Rejected('Multipart form required.',415);
  const length=req.headers.get('content-length');
  if(!length||!/^\d+$/.test(length))throw new Rejected('Content length required.',411);
  if(Number(length)>maxBytes*maxFiles+400000)throw new Rejected('Upload too large.',413);
  let form:FormData;
  try{form=await req.formData()}catch{throw new Rejected('Invalid multipart form.')}
  const fields:Record<string,string>={},files:File[]=[];
  for(const [key,value] of form){
    if(key===fileKey&&typeof value!=='string'){files.push(value);continue}
    if(!allowed.includes(key)||typeof value!=='string'||Object.hasOwn(fields,key))throw new Rejected('Unexpected or repeated field.');
    fields[key]=value.trim();
  }
  if(!files.length||files.length>maxFiles)throw new Rejected('Invalid number of images.');
  const sharp=(await import('sharp')).default;
  const images=[];
  for(const file of files){
    if(file.size>maxBytes)throw new Rejected('Image too large.',413);
    const ext=/^[^/\\\x00-\x1f]+\.(png|jpe?g|webp|gif)$/i.exec(file.name)?.[1].toLowerCase();
    const format=ext==='jpg'?'jpeg':ext;
    if(!ext||!file.size||file.type!=='image/'+format)throw new Rejected('Invalid image type.');
    const bytes=Buffer.from(await file.arrayBuffer());
    try{
      const decoder=sharp(bytes,{limitInputPixels:16000000,failOn:'warning'});
      const meta=await decoder.metadata();
      if(meta.format!==format||(meta.pages??1)!==1)throw Error('format');
      await decoder.raw().toBuffer();
    }catch{throw new Rejected('Invalid or unsupported image.')}
    images.push({ext,bytes});
  }
  return {fields,images};
}

export class MediaChanges {
  private created:string[]=[];
  private staged:{original:string,pending:string}[]=[];
  async save(c:PoolConnection,kind:'items'|'item_sub_category'|'category'|'newsletters',image:{ext:string,bytes:Buffer}){
    const dir=kind==='newsletters'?await folder('qa','newsletters'):await folder('public','upload',kind);
    if(kind==='newsletters'&&relative(dir,resolve(process.env.SOURCEINDIA_NEWSLETTERS_QA_STORAGE_ROOT??''))!=='')
      throw new Rejected('Newsletter storage mismatch.',403);
    const uuid=randomUUID(),name=uuid+'.'+image.ext,file=join(dir,name);
    const handle=await open(file,'wx',0o600);
    this.created.push(file);
    try{await handle.writeFile(image.bytes)}finally{await handle.close()}
    const stored='upload/'+kind+'/'+name;
    const result=await write(c,'INSERT INTO upload_images (uuid,file,created_at,updated_at) VALUES (?,?,NOW(),NOW())',[uuid,stored]);
    return {id:result.insertId,file:stored};
  }
  async stage(original:string){
    const info=await lstat(original);
    if(!info.isFile()||info.nlink!==1)throw new Rejected('Unsafe category file.',409);
    const pending=join(await folder('qa','pending'),randomUUID());
    await rename(original,pending);
    this.staged.push({original,pending});
  }
  async finish(committed:boolean){
    const jobs=committed?this.staged.map(x=>unlink(x.pending)):
      [...this.created.map(x=>unlink(x)),...this.staged.map(x=>rename(x.pending,x.original))];
    const results=await Promise.allSettled(jobs);
    if(results.some(x=>x.status==='rejected'))throw Error('Media cleanup failed');
  }
}

export async function isolatedWrite(req:NextRequest,task:(c:PoolConnection,media:MediaChanges)=>Promise<Response>){
  const session=readAdminSession(req.cookies.get(adminSessionCookie)?.value);
  if(!session)return reply({message:'Admin login required.'},401);
  const expected=Buffer.from(process.env.SOURCEINDIA_ISOLATED_UPLOAD_TOKEN??'');
  const supplied=Buffer.from(req.headers.get('x-sourceindia-qa-token')??'');
  if(!isolatedUploadsEnabled()||!adminFaqSameOrigin(req)||expected.length<32||expected.length!==supplied.length||!timingSafeEqual(expected,supplied))
    return reply({message:'Isolated authorization required.'},403);
  const c=await localAccountDatabase()?.getConnection().catch(()=>null);
  if(!c)return reply({message:'Database unavailable.'},503);
  const media=new MediaChanges();
  let active=false,committed=false,committing=false,discard=false;
  try{
    const [identity]=await rows(c,'SELECT DATABASE() db, SUBSTRING_INDEX(CURRENT_USER(),\'@\',1) account');
    if(identity.db!==process.env.DB_NAME||identity.account!==process.env.DB_USER)throw new Rejected('Database identity mismatch.',403);
    await c.beginTransaction();active=true;
    if(!(await rows(c,'SELECT admin_id FROM admins WHERE admin_id=? AND status=1 LOCK IN SHARE MODE',[Number(session.id)])).length)
      throw new Rejected('Active admin required.',403);
    const response=await task(c,media);
    // A taxonomy conflict deliberately commits its audit record only.
    committing=true;await c.commit();committed=true;active=false;
    await media.finish(true);
    return response;
  }catch(e){
    if(committing){
      discard=true;
      return reply({message:committed?'Committed. Staged file cleanup needs inspection.':'Commit outcome unknown. Inspect QA data and files before retry.'},503);
    }
    try{
      if(active)await c.rollback();
      await media.finish(false);
    }catch{discard=true;return reply({message:'Rollback or file cleanup needs inspection.'},503)}
    return e instanceof Rejected?reply({message:e.message},e.status):reply({message:'Isolated write failed.'},503);
  }finally{if(discard)c.destroy();else c.release()}
}
