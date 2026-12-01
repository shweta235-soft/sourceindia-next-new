import type {NextRequest} from 'next/server';
import {bulk182EnquiriesPost} from '@/lib/localBulk182EnquirySubmissions';
export const runtime='nodejs';
export async function POST(req:NextRequest){return bulk182EnquiriesPost(req,'send-message-connect');}
