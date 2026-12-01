export const runtime='nodejs';
import {patchActivityDelete} from '@/lib/localBulk191CoreActivityWrites';
export async function PATCH(req:Request,{params}:{params:Promise<{id:string}>}){return patchActivityDelete(req as import('next/server').NextRequest,(await params).id);}
