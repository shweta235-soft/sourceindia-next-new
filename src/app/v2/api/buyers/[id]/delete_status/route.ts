import type {NextRequest} from 'next/server';
import {bulk169BuyerDeleteStatus} from '@/lib/localBulk169BuyersWrites';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk169BuyerDeleteStatus(req,(await params).id);}
