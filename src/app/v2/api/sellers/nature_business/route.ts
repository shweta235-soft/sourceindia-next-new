import type {NextRequest} from 'next/server';
import {bulk170SellerGet} from '@/lib/localBulk170Sellers';
export const runtime='nodejs';
export async function GET(req:NextRequest){return bulk170SellerGet(req,'nature_business');}
