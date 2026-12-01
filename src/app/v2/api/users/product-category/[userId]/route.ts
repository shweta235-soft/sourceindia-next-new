import type {NextRequest} from 'next/server';
import {bulk184ProductCategoryGet} from '@/lib/localBulk184Users';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest, context:{params:Promise<{userId:string}>}):Promise<Response>{const {userId}=await context.params;return bulk184ProductCategoryGet(req,userId);}
