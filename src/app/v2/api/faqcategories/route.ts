import type {NextRequest} from 'next/server';
import {createFaqCategory} from '@/lib/localBulk153FaqCategoryWrites';
import {getFaqCategories} from '@/lib/localBulk118PublicReads';
export const runtime='nodejs';
export const GET=getFaqCategories;

// BULK198 compact-path alias for guarded FAQ writes
export async function POST(req:NextRequest){return createFaqCategory(req);}
