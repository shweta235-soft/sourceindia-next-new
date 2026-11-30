import type { NextRequest } from 'next/server';
import { getItemType } from '@/lib/localBulk157ItemCategory';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{category_id:string}>}){return getItemType((await params).category_id);}
