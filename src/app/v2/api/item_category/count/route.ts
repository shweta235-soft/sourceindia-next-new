import type { NextRequest } from 'next/server';
import { countCategories } from '@/lib/localBulk157ItemCategory';
export const runtime='nodejs';
export async function GET(){return countCategories();}
