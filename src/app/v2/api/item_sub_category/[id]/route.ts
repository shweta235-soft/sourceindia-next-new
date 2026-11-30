import {detail} from '@/lib/localBulk161ItemSubcategory';
export const runtime='nodejs';
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){return detail((await params).id);}
