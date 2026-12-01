import type { NextRequest } from 'next/server';
import { categoryProductCategories } from '@/lib/localBulk175Categories';
export const runtime='nodejs';
export async function GET(req:NextRequest){return categoryProductCategories(req);}
