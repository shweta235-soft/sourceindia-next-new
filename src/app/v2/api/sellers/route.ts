import type {NextRequest} from 'next/server';
import {bulk170SellerGet} from '@/lib/localBulk170Sellers';
export const runtime='nodejs';
export async function GET(req:NextRequest){return bulk170SellerGet(req,'list');}
import {bulk170CreateSeller} from '@/lib/localBulk170SellerCreate';
export async function POST(req:NextRequest){return bulk170CreateSeller(req);}
