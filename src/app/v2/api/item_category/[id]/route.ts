import type { NextRequest } from 'next/server';
import { categoryDetail } from '@/lib/localBulk157ItemCategory';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){return categoryDetail((await params).id);}
