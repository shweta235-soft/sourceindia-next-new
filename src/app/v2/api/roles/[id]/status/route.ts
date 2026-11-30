import type {NextRequest} from 'next/server';
import {bulk173RolesWrite} from '@/lib/localBulk173RolesWrites';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 return bulk173RolesWrite(req,'status',(await params).id);
}
