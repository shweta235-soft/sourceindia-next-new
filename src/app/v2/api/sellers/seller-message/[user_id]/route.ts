import type {NextRequest} from 'next/server';
import {bulk171SellerGet} from '@/lib/localBulk171Sellers';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{user_id:string}>}){return bulk171SellerGet(req,'seller-message',(await params).user_id);}
