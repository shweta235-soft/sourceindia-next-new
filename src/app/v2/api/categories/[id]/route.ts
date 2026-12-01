import {categoryDetail} from '@/lib/localBulk174Categories';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){return categoryDetail((await params).id);}

import type {NextRequest} from 'next/server';
import {categoryUpdate,categoryDelete} from '@/lib/localBulk176CategoriesWrites';
export async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){return categoryUpdate(req,(await params).id);}
export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){return categoryDelete(req,(await params).id);}
