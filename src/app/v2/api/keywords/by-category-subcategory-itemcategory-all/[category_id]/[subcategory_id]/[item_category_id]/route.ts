import type {NextRequest} from 'next/server';
import {get,write} from '@/lib/localBulk163Keywords';
export const runtime='nodejs';
type Ctx={params:Promise<{category_id:string;subcategory_id:string;item_category_id:string}>};
export async function GET(r:NextRequest,c:Ctx){const p=await c.params;return get(r,'hierarchy-all',[p.category_id,p.subcategory_id,p.item_category_id]);}
