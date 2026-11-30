import type { NextRequest } from 'next/server';
import { listCategories } from '@/lib/localBulk157ItemCategory';
export const runtime='nodejs';
export async function GET(req:NextRequest){return listCategories(req);}
import {create as bulk158Create} from '@/lib/localBulk158ItemCategoryWrites';
export async function POST(req:NextRequest){return bulk158Create(req);}
