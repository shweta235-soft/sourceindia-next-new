import type {NextRequest} from 'next/server';
import {categoryList} from '@/lib/localBulk174Categories';
export const runtime='nodejs';
export async function GET(req:NextRequest){return categoryList(req);}
