import {detail} from '@/lib/localBulk161ItemSubcategory';
export const runtime='nodejs';
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){return detail((await params).id);}
import type {NextRequest} from 'next/server';
import {update,remove} from '@/lib/localBulk162ItemSubcategoryWrites';
export async function PUT(r:NextRequest,{params}:{params:Promise<{id:string}>}){return update(r,(await params).id);}
export async function DELETE(r:NextRequest,{params}:{params:Promise<{id:string}>}){return remove(r,(await params).id);}