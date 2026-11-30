import type {NextRequest} from 'next/server';
import {listSellerMailHistories} from '@/lib/localBulk149SellerMailHistories';
export async function GET(req:NextRequest){return listSellerMailHistories(req);}
