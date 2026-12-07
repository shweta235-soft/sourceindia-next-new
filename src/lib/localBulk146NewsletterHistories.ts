/** BULK146: Original Express newsletter history reads; no mutations. */
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

const respond=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const utcDate=(column:'created_at'|'updated_at')=>
  `CASE WHEN h.${column} IS NULL OR YEAR(h.${column})=0 OR MONTH(h.${column})=0 OR DAYOFMONTH(h.${column})=0 THEN NULL ELSE CONCAT(LEFT(DATE_FORMAT(DATE_ADD(h.${column}, INTERVAL TIMESTAMPDIFF(SECOND, NOW(), UTC_TIMESTAMP()) SECOND), '%Y-%m-%dT%H:%i:%s.%f'),23),'Z') END AS ${column}`;
const parsePositive=(value:string)=>/^\d{1,9}$/.test(value)&&Number(value)>0&&Number.isSafeInteger(Number(value))?Number(value):null;
const likeEscape=(value:string)=>value.replace(/[\\%_]/g,match=>'\\'+match);

export async function newsletterHistoriesCount(req:NextRequest){
 const raw=req.nextUrl.searchParams.get('newsLatter_id');
 if(!raw)return respond({error:'newsLatter_id is required'},400);
 // Match the legacy filter for real newsletter IDs; reject unsafe inputs rather than building SQL.
 const id=parsePositive(raw);if(id===null)return respond({error:'Invalid newsLatter_id'},400);
 const db=localAccountDatabase();if(!db)return respond({error:'Local database unavailable'},503);
 try{
  const [rows]=await db.execute<RowDataPacket[]>(`SELECT COUNT(*) AS \`all\`,COALESCE(SUM(is_mail=1),0) AS mailSent,COALESCE(SUM(is_mail=0),0) AS mailUnSent,COALESCE(SUM(email_view_count=1),0) AS mailOpen,COALESCE(SUM(email_view_count=0),0) AS mailNotOpen FROM news_latter_histories WHERE newsLatter_id=?`,[id]);
  const row=rows[0];return respond({all:Number(row?.all??0),mailSent:Number(row?.mailSent??0),mailUnSent:Number(row?.mailUnSent??0),mailOpen:Number(row?.mailOpen??0),mailNotOpen:Number(row?.mailNotOpen??0)});
 }catch{return respond({error:'Server Error'},500);}
}

export async function newsletterHistoriesServerSide(req:NextRequest){
 const q=req.nextUrl.searchParams;
 const page=parsePositive(q.get('page')??'1'),limit=parsePositive(q.get('limit')??'10');
 if(page===null||limit===null||limit>500)return respond({error:'Invalid pagination'},400);
 const newsletter=q.get('newsLatter_id');const id=newsletter?parsePositive(newsletter):null;
 if(newsletter&&id===null)return respond({error:'Invalid newsLatter_id'},400);
 const search=q.get('search')??'';
 if(search.length>255)return respond({error:'Search too long'},400);
 const columns:Record<string,string>={id:'h.news_latter_history_id',is_mail:'h.is_mail',created_at:'h.created_at',updated_at:'h.updated_at',code:'h.code',email_view_count:'h.email_view_count',user_name:"CONCAT(u.fname, ' ', u.lname)"};
 const requested=q.get('sortBy')??'id';
 const valid=Object.prototype.hasOwnProperty.call(columns,requested);
 const sort=q.get('sort')??'DESC';const direction=(sort==='DESC'||sort==='ASC')?sort:'ASC';
 const order=valid?`${columns[requested]} ${direction}`:'h.news_latter_history_id DESC';
 const where:string[]=[];const args:(number|string)[]=[];
 if(id!==null){where.push('h.newsLatter_id=?');args.push(id);}
 if(search){where.push("CONCAT(u.fname, ' ', u.lname) LIKE ? ESCAPE '\\\\'");args.push('%'+likeEscape(search)+'%');}
 const filter=where.length?' WHERE '+where.join(' AND '):'';
 const join=' FROM news_latter_histories h LEFT JOIN users u ON u.user_id=CAST(h.user_id AS UNSIGNED)';
 const db=localAccountDatabase();if(!db)return respond({error:'Local database unavailable'},503);
 try{
  const [[totals],[filtered],[rows]]=await Promise.all([
   db.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total${join}${filter}`,args),
   db.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total${join}${filter}`,args),
   db.execute<RowDataPacket[]>(`SELECT h.news_latter_history_id AS id,h.user_id,CONCAT(u.fname,' ',u.lname) AS user_name,u.is_seller AS user_is_seller,h.is_mail,h.code,h.email_view_count,${utcDate('created_at')},${utcDate('updated_at')}${join}${filter} ORDER BY ${order} LIMIT ? OFFSET ?`,[...args,limit,(page-1)*limit]),
  ]);
  return respond({data:rows.map(r=>({...r})),totalRecords:Number(totals[0]?.total??0),filteredRecords:Number(filtered[0]?.total??0)});
 }catch{return respond({error:'Server Error'},500);}
}
