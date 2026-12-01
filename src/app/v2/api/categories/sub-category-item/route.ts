import type { NextRequest } from 'next/server';
import { categoryHierarchy } from '@/lib/localBulk175Categories';
export const runtime='nodejs';
export async function GET(req:NextRequest){return categoryHierarchy(req,'sub-category-item');}
