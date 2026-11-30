import type {NextRequest} from 'next/server';
import {getSubCategory} from '@/lib/localBulk151SubCategories';
import {updateSubCategory,deleteSubCategory} from '@/lib/localBulk152SubCategories';
type Ctx={params:Promise<{id:string}>};
export async function GET(_req:Request,{params}:Ctx){return getSubCategory((await params).id);}
export async function PUT(req:NextRequest,{params}:Ctx){return updateSubCategory(req,(await params).id);}
export async function DELETE(req:NextRequest,{params}:Ctx){return deleteSubCategory(req,(await params).id);}
