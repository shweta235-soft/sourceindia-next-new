export const runtime='nodejs';
import {patchCore} from '@/lib/localBulk191CoreActivityWrites';
export async function PATCH(req:Request,{params}:{params:Promise<{id:string}>}){return patchCore(req as import('next/server').NextRequest,(await params).id,'is_delete');}
