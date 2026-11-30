import type { NextRequest } from 'next/server';
import { getItemCategories } from '@/lib/localBulk157ItemCategory';
export const runtime='nodejs';
export async function GET(req:NextRequest){return getItemCategories(req);}
