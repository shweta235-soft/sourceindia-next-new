import {byCategory} from '@/lib/localBulk151SubCategories';
type Ctx={params:Promise<{category:string}>};
export async function GET(_req:Request,{params}:Ctx){return byCategory((await params).category,false);}
