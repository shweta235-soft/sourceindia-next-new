import type {NextRequest} from 'next/server';
import {importRows} from '@/lib/localBulk158ItemCategoryWrites';
export const runtime='nodejs';
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){return importRows(req,(await params).id);}
