import type {NextRequest} from 'next/server';
import {buyerEnquiryGet} from '@/lib/localBulk156BuyerEnquiries';
export const runtime='nodejs';
export async function GET(req:NextRequest){return buyerEnquiryGet(req,'admin-list');}
