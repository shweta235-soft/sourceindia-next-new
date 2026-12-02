import type {NextRequest} from 'next/server';
import {categoryList} from '@/lib/localBulk174Categories';
export const runtime='nodejs';
export async function GET(req:NextRequest){return categoryList(req);}


import {bulk200CategoryCreate} from '@/lib/localBulk200CategoryCreate';
export async function POST(req:NextRequest){return bulk200CategoryCreate(req);}
