import type {NextRequest} from 'next/server';
import {subCategoriesByCategories} from '@/lib/localBulk152SubCategories';
export function POST(req:NextRequest){return subCategoriesByCategories(req);}
