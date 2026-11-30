import type {NextRequest} from 'next/server';
import {itemsRead,createItem} from '@/lib/localBulk159Items';
export const runtime='nodejs';
export async function GET(req:NextRequest){return itemsRead(req,'list');}
export async function POST(req:NextRequest){return createItem(req);}
