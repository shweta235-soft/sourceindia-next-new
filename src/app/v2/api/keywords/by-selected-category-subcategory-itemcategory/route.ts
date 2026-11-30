import type {NextRequest} from 'next/server';
import {selectedKeywordSubcategories} from '@/lib/localBulk164Keywords';
export const runtime='nodejs';
export async function POST(req:NextRequest){return selectedKeywordSubcategories(req);}
