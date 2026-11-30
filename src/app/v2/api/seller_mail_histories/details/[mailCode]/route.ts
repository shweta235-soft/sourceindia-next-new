import type {NextRequest} from 'next/server';
import {sellerMailDetails} from '@/lib/localBulk149SellerMailHistories';
type Context={params:Promise<{mailCode:string}>};
export async function GET(req:NextRequest,{params}:Context){return sellerMailDetails(req,(await params).mailCode);}
