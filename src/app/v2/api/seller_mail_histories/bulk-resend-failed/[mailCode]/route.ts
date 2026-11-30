import type {NextRequest} from 'next/server';
import {bulkResendFailedSellerMail} from '@/lib/localBulk149SellerMailHistories';
type Context={params:Promise<{mailCode:string}>};
export async function POST(req:NextRequest,{params}:Context){return bulkResendFailedSellerMail(req,(await params).mailCode);}
