import type {NextRequest} from 'next/server';
import {bulk178OpenEnquiry} from '@/lib/localBulk178OpenEnquiries';
export const runtime='nodejs';
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string} >}){return bulk178OpenEnquiry(request,'detail',(await params).id);}
export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string} >}){return bulk178OpenEnquiry(request,'delete',(await params).id);}
