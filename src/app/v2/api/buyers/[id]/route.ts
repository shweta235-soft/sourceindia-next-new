import type {NextRequest} from 'next/server';
import {bulk168Read} from '@/lib/localBulk168Buyers';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk168Read(req,'detail',(await params).id);}
