import type {NextRequest} from 'next/server';
import {grid} from '@/lib/localBulk161ItemSubcategory';
export const runtime='nodejs';
export async function GET(r:NextRequest){return grid(r);}
