import type {NextRequest} from 'next/server';
import {adminOpenEnquiryDetail} from '@/lib/localBulk193BuyerEnquiries';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 return adminOpenEnquiryDetail(req,(await params).id);
}
