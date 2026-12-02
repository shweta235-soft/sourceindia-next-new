import type {NextRequest} from 'next/server';
import {byId, hardDelete, update} from '@/lib/localBulk188Products';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 return byId(req,id);
}
export async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 return update(req,id);
}
export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 return hardDelete(req,id);
}
