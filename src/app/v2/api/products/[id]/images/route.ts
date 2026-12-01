import type {NextRequest} from 'next/server';
import {appendImages} from '@/lib/localBulk189ProductWrites';
export const runtime='nodejs';
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 return appendImages(req,(await params).id);
}
