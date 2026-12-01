import type {NextRequest} from 'next/server';
import {bulk178OpenEnquiry} from '@/lib/localBulk178OpenEnquiries';
export const runtime='nodejs';
export async function POST(request:NextRequest){return bulk178OpenEnquiry(request,'check-chats');}
