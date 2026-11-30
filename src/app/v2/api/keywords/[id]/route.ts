import type {NextRequest} from 'next/server';
import {getKeywordDetail,updateKeyword,deleteKeyword} from '@/lib/localBulk164Keywords';
export const runtime='nodejs';
type C={params:Promise<{id:string}>};
export async function GET(_req:NextRequest,{params}:C){return getKeywordDetail((await params).id);}
export async function PUT(req:NextRequest,{params}:C){return updateKeyword(req,(await params).id);}
export async function DELETE(req:NextRequest,{params}:C){return deleteKeyword(req,(await params).id);}
