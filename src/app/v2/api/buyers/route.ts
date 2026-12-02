import type {NextRequest} from 'next/server';
import {bulk202ReadList} from '@/lib/localBulk202BuyersRead';
export const runtime='nodejs';
export async function GET(req:NextRequest){return bulk202ReadList(req);}

import {bulk169CreateBuyer} from '@/lib/localBulk169BuyersWrites';
export async function POST(req:NextRequest){return bulk169CreateBuyer(req);}
