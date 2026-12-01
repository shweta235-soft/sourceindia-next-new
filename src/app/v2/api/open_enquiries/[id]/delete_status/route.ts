import type {NextRequest} from 'next/server';
import {bulk179OpenWrite} from '@/lib/localBulk179OpenEnquiryWrites';
export const runtime='nodejs';
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk179OpenWrite(request,'delete_status',(await params).id);}
