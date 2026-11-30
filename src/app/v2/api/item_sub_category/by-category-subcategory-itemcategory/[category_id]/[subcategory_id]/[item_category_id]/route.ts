import {hierarchy} from '@/lib/localBulk161ItemSubcategory';
export const runtime='nodejs';
export async function GET(_:Request,{params}:{params:Promise<{category_id:string;subcategory_id:string;item_category_id:string}>}){const p=await params;return hierarchy(p.category_id,p.subcategory_id,p.item_category_id,false);}
