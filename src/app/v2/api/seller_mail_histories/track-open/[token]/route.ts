import type {NextRequest} from 'next/server';
import {trackSellerMailOpen} from '@/lib/localBulk149SellerMailHistories';
type Context={params:Promise<{token:string}>};
export async function GET(req:NextRequest,{params}:Context){return trackSellerMailOpen(req,(await params).token);}
