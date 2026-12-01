import type {NextRequest} from 'next/server';
import {updateFaqCategory,deleteFaqCategory} from '@/lib/localBulk153FaqCategoryWrites';
import {getFaqCategoryById} from '@/lib/localBulk118PublicReads';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){return getFaqCategoryById((await params).id);}

// BULK198 compact-path aliases for guarded FAQ writes
export async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){return updateFaqCategory(req,(await params).id);}
export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){return deleteFaqCategory(req,(await params).id);}
