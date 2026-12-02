import type {NextRequest} from 'next/server';
import {bulk200SellerMailCron} from '@/lib/localBulk200SellerMailCron';
export const runtime='nodejs';
export async function GET(req:NextRequest){return bulk200SellerMailCron(req);}
