import type {NextRequest} from 'next/server';
import {removeImage} from '@/lib/localBulk189ProductWrites';
export const runtime='nodejs';
export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string;imageId:string}>}){
 const {id,imageId}=await params;
 return removeImage(req,id,imageId);
}
