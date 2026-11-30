import type {NextRequest} from 'next/server';
import {bulk172SellerMailWrite} from '@/lib/localBulk172SellerMail';
export const runtime='nodejs';
export async function POST(req:NextRequest){return bulk172SellerMailWrite(req,'message');}
