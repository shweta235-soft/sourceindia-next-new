import type {NextRequest} from 'next/server';
import {listSubCategories,createSubCategory} from '@/lib/localBulk151SubCategories';
export function GET(req:NextRequest){return listSubCategories(req);}
export function POST(req:NextRequest){return createSubCategory(req);}
