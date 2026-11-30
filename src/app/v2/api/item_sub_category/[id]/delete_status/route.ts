import type {NextRequest} from 'next/server';
import {patchDeleteStatus} from '@/lib/localBulk162ItemSubcategoryWrites';
export const runtime='nodejs';
export async function PATCH(r:NextRequest,{params}:{params:Promise<{id:string}>}){return patchDeleteStatus(r,(await params).id);}
