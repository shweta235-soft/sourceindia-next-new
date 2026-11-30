import type {NextRequest} from 'next/server';
import {createFaqCategory} from '@/lib/localBulk153FaqCategoryWrites';
import {getFaqCategories} from '@/lib/localBulk118PublicReads';
export const runtime='nodejs';
export const GET=getFaqCategories;

export async function POST(req:NextRequest){return createFaqCategory(req);}
