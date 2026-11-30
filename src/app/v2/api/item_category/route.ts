import type { NextRequest } from 'next/server';
import { listCategories } from '@/lib/localBulk157ItemCategory';
export const runtime='nodejs';
export async function GET(req:NextRequest){return listCategories(req);}
