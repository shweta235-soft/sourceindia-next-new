import type { NextRequest } from 'next/server';
import { gridCategories } from '@/lib/localBulk157ItemCategory';
export const runtime='nodejs';
export async function GET(req:NextRequest){return gridCategories(req);}
