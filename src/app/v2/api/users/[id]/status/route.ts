import type {NextRequest} from 'next/server';
import {bulk184UserPatch} from '@/lib/localBulk184Users';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function PATCH(req:NextRequest, context:{params:Promise<{id:string}>}):Promise<Response>{const {id}=await context.params;return bulk184UserPatch(req,id);}
