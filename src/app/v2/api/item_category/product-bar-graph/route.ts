import type { NextRequest } from 'next/server';
import { productGraph } from '@/lib/localBulk157ItemCategory';
export const runtime='nodejs';
export async function GET(){return productGraph();}
