import {getSubCategory} from '@/lib/localBulk151SubCategories';
type Ctx={params:Promise<{id:string}>};
export async function GET(_req:Request,{params}:Ctx){return getSubCategory((await params).id);}
