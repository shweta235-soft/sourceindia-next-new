import type {NextRequest} from 'next/server';
import {subAdminDetail,updateSubAdmin,deleteSubAdmin} from '@/lib/localBulk150SubAdmin';
export const runtime='nodejs';
type Context={params:Promise<{id:string}>};
export async function GET(req:NextRequest,{params}:Context){return subAdminDetail(req,(await params).id);}
export async function PUT(req:NextRequest,{params}:Context){return updateSubAdmin(req,(await params).id);}
export async function DELETE(req:NextRequest,{params}:Context){return deleteSubAdmin(req,(await params).id);}
