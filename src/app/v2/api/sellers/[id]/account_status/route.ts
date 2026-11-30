import type {NextRequest} from 'next/server';
import {bulk171SellerWrite} from '@/lib/localBulk171Sellers';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk171SellerWrite(req,'account_status',(await params).id);}
