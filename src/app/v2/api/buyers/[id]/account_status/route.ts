import type {NextRequest} from 'next/server';
import {bulk168Write} from '@/lib/localBulk168Buyers';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk168Write(req,'account_status',(await params).id);}
