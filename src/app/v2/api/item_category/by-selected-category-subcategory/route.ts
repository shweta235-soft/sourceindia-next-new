import type {NextRequest} from 'next/server';
import {selected} from '@/lib/localBulk158ItemCategoryWrites';
export const runtime='nodejs';
export async function POST(req:NextRequest){return selected(req);}
