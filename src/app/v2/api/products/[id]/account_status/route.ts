import type {NextRequest} from 'next/server';
import {productApproval} from '@/lib/localBulk189ProductWrites';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 return productApproval(req,(await params).id);
}
