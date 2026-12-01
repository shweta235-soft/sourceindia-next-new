import type {NextRequest} from 'next/server';
import {bulk179OpenWrite} from '@/lib/localBulk179OpenEnquiryWrites';
export const runtime='nodejs';
export async function POST(request:NextRequest){return bulk179OpenWrite(request,'send-message');}
