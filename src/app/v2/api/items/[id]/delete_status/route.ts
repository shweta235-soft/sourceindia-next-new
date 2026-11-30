import type {NextRequest} from 'next/server';
import {patchItem} from '@/lib/localBulk160ItemsWrites';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){return patchItem(req,(await params).id,'is_delete');}
