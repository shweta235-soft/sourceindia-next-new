/** BULK251: Read-only delivery of native uploaded product images only. */
import type { NextRequest } from 'next/server';
import { isAbsolute, resolve, join, sep } from 'node:path';
import { realpath, stat, readFile } from 'node:fs/promises';
import type { RowDataPacket } from 'mysql2/promise';
import { localAccountDatabase } from '@/lib/localAccountDatabase';
import { productionWritesEnabled } from '@/lib/sourceindiaProductionWrites';

export const runtime = 'nodejs';
const fileNamePattern=/^si189-[0-9a-f]{32}\.(?:jpg|jpeg|png|webp)$/i;
const noFile=()=>new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
export async function GET(_req:NextRequest,{params}:{params:Promise<{filename:string}>}){
 const filename=(await params).filename;
 if(!fileNamePattern.test(filename))return noFile();
 const input=(productionWritesEnabled()?process.env.SOURCEINDIA_UPLOAD_ROOT:process.env.BULK189_QA_UPLOAD_ROOT)?.trim()??'';
 if(!input||!isAbsolute(input))return noFile();
 const root=resolve(input),project=resolve(process.cwd());
 if(root.length<12||root===project||root.startsWith(project+sep)||root===resolve('/'))return noFile();
 if(!productionWritesEnabled()&&!root.split(/[\\/]/).some(x=>/^(qa|test|sandbox)([-_].*)?$/i.test(x)))return noFile();
 const relative=`upload/products/${filename}`;
 const pool=localAccountDatabase();if(!pool)return new Response(null,{status:503});
 try{
  const [matches]=await pool.execute<RowDataPacket[]>(`SELECT ui.upload_image_id
     FROM upload_images ui INNER JOIN products p
     ON (p.file_id=ui.upload_image_id OR FIND_IN_SET(ui.upload_image_id,p.file_ids)>0)
     WHERE ui.file=? AND p.is_delete=0 LIMIT 1`,[relative]);
  if(!matches.length)return noFile();
  const rootReal=await realpath(root);
  const filePath=await realpath(join(root,'upload','products',filename));
  if(!filePath.startsWith(rootReal+sep))return noFile();
  const info=await stat(filePath);
  if(!info.isFile()||info.size<12||info.size>5*1024*1024)return noFile();
  const bytes=await readFile(filePath);
  const ext=filename.slice(filename.lastIndexOf('.')).toLowerCase();
  const mime=ext==='.png'?'image/png':ext==='.webp'?'image/webp':'image/jpeg';
  const valid=ext==='.png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):
    ext==='.webp'?bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP':
    bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  if(!valid)return noFile();
  return new Response(new Uint8Array(bytes),{headers:{'Content-Type':mime,'Content-Length':String(bytes.length),'Cache-Control':'private, max-age=60','X-Content-Type-Options':'nosniff'}});
 }catch{return noFile();}
}
