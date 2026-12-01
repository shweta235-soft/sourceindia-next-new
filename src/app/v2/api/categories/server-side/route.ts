import type {NextRequest} from 'next/server';
import {categoryGrid} from '@/lib/localBulk174Categories';
export const runtime='nodejs';
export async function GET(req:NextRequest){return categoryGrid(req);}
