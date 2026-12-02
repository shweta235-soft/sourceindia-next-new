import type {NextRequest} from 'next/server';
import {hierarchy} from '@/lib/localBulk188Products';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{type:string, item_id:string}>}){
 const {type, item_id}=await params;
 return hierarchy(req,type,item_id);
}
