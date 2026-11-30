import type {NextRequest} from 'next/server';
import {bulk171SellerGet} from '@/lib/localBulk171Sellers';
export const runtime='nodejs';
export async function GET(req:NextRequest){return bulk171SellerGet(req,'seller-subcategories-by-user');}
