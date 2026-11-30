import type {NextRequest} from 'next/server';
import {itemsHierarchy} from '@/lib/localBulk159Items';
export const runtime='nodejs';
type Params={params:Promise<{category_id:string;subcategory_id:string;item_category_id:string;item_sub_category_id:string}>};
export async function GET(req:NextRequest,ctx:Params){return itemsHierarchy(req,await ctx.params,false);}
