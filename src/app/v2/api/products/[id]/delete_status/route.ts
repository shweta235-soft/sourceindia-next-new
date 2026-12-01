import type {NextRequest} from 'next/server';
import {productDeleteStatus} from '@/lib/localBulk189ProductWrites';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 return productDeleteStatus(req,(await params).id);
}
