import {categoryDetail} from '@/lib/localBulk174Categories';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){return categoryDetail((await params).id);}
