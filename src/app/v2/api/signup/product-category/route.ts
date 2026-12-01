import type {NextRequest} from 'next/server';
import {bulk184ProductCategoryGet} from '@/lib/localBulk184Users';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest):Promise<Response>{return bulk184ProductCategoryGet(req);}
