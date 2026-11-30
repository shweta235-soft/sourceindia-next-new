import type {NextRequest} from 'next/server';
import {bulk172GetEmailTemplate} from '@/lib/localBulk172SellerMail';
export const runtime='nodejs';
export async function GET(req:NextRequest){return bulk172GetEmailTemplate(req);}
