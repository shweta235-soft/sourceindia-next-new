import type {NextRequest} from 'next/server';
import {sellerMailGrid} from '@/lib/localBulk149SellerMailHistories';
export async function GET(req:NextRequest){return sellerMailGrid(req);}
