import type {NextRequest} from 'next/server';
import {companyReview} from '@/lib/localBulk188Products';
export const runtime='nodejs';
export async function POST(req:NextRequest){
 return companyReview(req);
}
