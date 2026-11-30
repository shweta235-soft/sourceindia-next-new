import type {NextRequest} from 'next/server';
import {get,write} from '@/lib/localBulk163Keywords';
export const runtime='nodejs';
type Ctx={params:Promise<{id:string}>};
export async function GET(r:NextRequest,c:Ctx){const p=await c.params;return get(r,'by-subcategory',[p.id]);}
