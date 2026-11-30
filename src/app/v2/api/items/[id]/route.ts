import type {NextRequest} from 'next/server';
import {itemsRead} from '@/lib/localBulk159Items';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){return itemsRead(req,'by-id',(await params).id);}
