import type {RowDataPacket,ResultSetHeader,PoolConnection} from 'mysql2/promise';

export async function syncKeyword(c:PoolConnection,id:number,name:string,status:number){
 const [main]=await c.execute<RowDataPacket[]>('SELECT product_keyword_id FROM product_keywords WHERE item_subcategory_id=? AND is_main=1 LIMIT 1 FOR UPDATE',[id]);
 let keyword=main[0];
 if(!keyword){const [legacy]=await c.execute<RowDataPacket[]>('SELECT product_keyword_id FROM product_keywords WHERE item_subcategory_id=? AND LOWER(name)=LOWER(?) LIMIT 1 FOR UPDATE',[id,name.trim().toLowerCase()]);keyword=legacy[0];}
 if(keyword){await c.execute<ResultSetHeader>('UPDATE product_keywords SET name=?,status=?,is_main=1,updated_at=NOW() WHERE product_keyword_id=?',[name,status,keyword.product_keyword_id]);}
 else {await c.execute<ResultSetHeader>('INSERT INTO product_keywords (name,item_subcategory_id,status,is_main) VALUES (?,?,?,1)',[name,id,status]);}
}
