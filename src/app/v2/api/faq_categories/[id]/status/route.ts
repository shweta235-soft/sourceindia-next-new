import type {NextRequest} from 'next/server';
import {patchFaqCategoryStatus} from '@/lib/localBulk153FaqCategoryWrites';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){return patchFaqCategoryStatus(req,(await params).id);}
