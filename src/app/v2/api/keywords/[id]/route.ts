import type {NextRequest} from 'next/server';
import {bulk200KeywordDetail} from '@/lib/localBulk200Keywords';
import {updateKeyword,deleteKeyword} from '@/lib/localBulk164Keywords';
export const runtime='nodejs';
type C={params:Promise<{id:string}>};
export async function GET(req:NextRequest,{params}:C){return bulk200KeywordDetail(req,(await params).id);}
export async function PUT(req:NextRequest,{params}:C){return updateKeyword(req,(await params).id);}
export async function DELETE(req:NextRequest,{params}:C){return deleteKeyword(req,(await params).id);}
