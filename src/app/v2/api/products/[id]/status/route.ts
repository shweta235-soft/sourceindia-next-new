import type {NextRequest} from 'next/server';
import {productStatus} from '@/lib/localBulk189ProductWrites';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 return productStatus(req,(await params).id);
}
