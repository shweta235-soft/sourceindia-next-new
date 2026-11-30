import type {NextRequest} from 'next/server';
import {selected} from '@/lib/localBulk161ItemSubcategory';
export const runtime='nodejs';
export async function POST(r:NextRequest){return selected(r);}
