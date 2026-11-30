import type {NextRequest} from 'next/server';
import {updateSubAdminStatus} from '@/lib/localBulk150SubAdmin';
export const runtime='nodejs';
type Context={params:Promise<{id:string}>};
export async function PATCH(req:NextRequest,{params}:Context){return updateSubAdminStatus(req,(await params).id);}
