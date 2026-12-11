import 'server-only';
import {lstat,readFile,realpath} from 'node:fs/promises';
import {join,relative} from 'node:path';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import type {NextRequest} from 'next/server';
import {integrationAdmin} from '@/lib/isolatedIntegrationAccess';

const reject=(status:number,message:string)=>Response.json({success:false,message},{status,headers:{'Cache-Control':'no-store'}});
type CompanyRow={company_id:number,user_id:number,category_sell:string,sub_category:string};

// The two historical columns are absent in the current schema. The private
// runner supplies a server-owned export with those exact fields. Never accept
// a path, category list or target user from an HTTP request.
export async function isolatedCompanyExport(req:NextRequest,c:PoolConnection):Promise<Response|CompanyRow[]>{
  const denied=await integrationAdmin(req,c);
  if(denied)return denied;
  if(new URL(req.url).search||req.headers.get('x-sourceindia-qa-import')!=='company-export')return reject(403,'Explicit isolated import required.');
  const file=join(process.cwd(),'qa','company-export.json');
  let input:unknown;
  try{
    const info=await lstat(file);
    if(!info.isFile()||info.nlink!==1||info.size>512*1024||relative(file,await realpath(file))!=='')return reject(422,'Unsafe or oversized export.');
    input=JSON.parse(await readFile(file,'utf8'));
  }catch{return reject(422,'Company export missing or malformed.')}
  if(!input||typeof input!=='object'||!('database' in input)||input.database!==process.env.DB_NAME||
     !('companies' in input)||!Array.isArray(input.companies)||!input.companies.length||input.companies.length>250)
    return reject(422,'Expected a non-empty export for this disposable database.');
  const seen=new Set<number>(),result:CompanyRow[]=[];
  for(const entry of input.companies){
    if(!entry||typeof entry!=='object'||Object.keys(entry).sort().join(',')!=='category_sell,company_id,sub_category')
      return reject(422,'Unexpected company fields.');
    const {company_id,category_sell,sub_category}=entry;
    const ids=/^[1-9]\d{0,9}(?:\s*,\s*[1-9]\d{0,9})*$/;
    if(!Number.isSafeInteger(company_id)||company_id<1||seen.has(company_id)||
       typeof category_sell!=='string'||!ids.test(category_sell)||typeof sub_category!=='string'||(sub_category!==''&&!ids.test(sub_category)))
      return reject(422,'Invalid or duplicate company mapping.');
    seen.add(company_id);
    const [sellers]=await c.execute<RowDataPacket[]>(`SELECT u.user_id FROM company_info ci JOIN users u ON u.company_id=ci.company_id
      WHERE ci.company_id=? AND ci.is_delete=0 AND u.is_delete=0 AND u.status=1 AND u.is_seller=1 FOR UPDATE`,[company_id]);
    if(sellers.length!==1)return reject(409,'Company needs exactly one active seller.');
    result.push({company_id,user_id:Number(sellers[0].user_id),category_sell,sub_category});
  }
  return result;
}
