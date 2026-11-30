import type {NextRequest} from 'next/server';
import {updateSubcategoryStatus} from '@/lib/localBulk164Keywords';
export const runtime='nodejs';
type C={params:Promise<{id:string}>};
export async function PATCH(req:NextRequest,{params}:C){return updateSubcategoryStatus(req,(await params).id);}
