import type {NextRequest} from 'next/server';
import {patchSubCategory} from '@/lib/localBulk152SubCategories';
type Ctx={params:Promise<{id:string}>};
export async function PATCH(req:NextRequest,{params}:Ctx){return patchSubCategory(req,(await params).id,'is_delete');}
