import type {NextRequest} from 'next/server';
import {changeStatus} from '@/lib/localBulk158ItemCategoryWrites';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){return changeStatus(req,(await params).id,'is_delete');}
