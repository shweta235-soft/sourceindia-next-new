import type {NextRequest} from 'next/server';
import {categoryPatch} from '@/lib/localBulk174Categories';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){return categoryPatch(req,(await params).id,'top_category');}
