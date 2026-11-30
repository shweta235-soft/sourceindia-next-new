import type {NextRequest} from 'next/server';
import {itemsSelected} from '@/lib/localBulk159Items';
export const runtime='nodejs';
export async function POST(req:NextRequest){return itemsSelected(req);}
