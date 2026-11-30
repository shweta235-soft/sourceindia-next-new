import type {NextRequest} from 'next/server';
import {deleteSellerMailHistory} from '@/lib/localBulk149SellerMailHistories';
type Context={params:Promise<{id:string}>};
export async function DELETE(req:NextRequest,{params}:Context){return deleteSellerMailHistory(req,(await params).id);}
