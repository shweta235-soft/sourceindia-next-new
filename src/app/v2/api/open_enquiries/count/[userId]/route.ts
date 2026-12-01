import type {NextRequest} from 'next/server';
import {bulk178OpenEnquiry} from '@/lib/localBulk178OpenEnquiries';
export const runtime='nodejs';
export async function GET(request:NextRequest,{params}:{params:Promise<{userId:string} >}){return bulk178OpenEnquiry(request,'count-user',(await params).userId);}
