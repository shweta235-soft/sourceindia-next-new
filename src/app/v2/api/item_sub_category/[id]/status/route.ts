import type {NextRequest} from 'next/server';
import {patchStatus} from '@/lib/localBulk162ItemSubcategoryWrites';
export const runtime='nodejs';
export async function PATCH(r:NextRequest,{params}:{params:Promise<{id:string}>}){return patchStatus(r,(await params).id);}
