import type {NextRequest} from 'next/server';
import {bulk170SellerWrite} from '@/lib/localBulk170Sellers';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk170SellerWrite(req,'status',(await params).id);}
