import {getDetail} from '@/lib/localBulk119PublicReads';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){return getDetail('pages',(await params).id);}
import type {NextRequest} from 'next/server';
import {bulk167UpdatePage} from '@/lib/localBulk167PagesWrite';
export async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk167UpdatePage(req,(await params).id);}
