import type {NextRequest} from 'next/server';
import {updateSellerMailFlag} from '@/lib/localBulk149SellerMailHistories';
type Context={params:Promise<{id:string}>};
export async function PATCH(req:NextRequest,{params}:Context){return updateSellerMailFlag(req,(await params).id,'is_delete');}
