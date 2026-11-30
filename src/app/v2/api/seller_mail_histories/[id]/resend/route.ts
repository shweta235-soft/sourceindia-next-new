import type {NextRequest} from 'next/server';
import {resendSellerMail} from '@/lib/localBulk149SellerMailHistories';
type Context={params:Promise<{id:string}>};
export async function POST(req:NextRequest,{params}:Context){return resendSellerMail(req,(await params).id);}
