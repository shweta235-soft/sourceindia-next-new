import type {NextRequest} from 'next/server';
import {list,create} from '@/lib/localBulk161ItemSubcategory';
export const runtime='nodejs';
export async function GET(r:NextRequest){return list(r);}
export async function POST(r:NextRequest){return create(r);}
