import type {NextRequest} from 'next/server';
import {bulk183QaFileGet} from '@/lib/localBulk183UsersProfile';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{filename:string}>}){return bulk183QaFileGet(req,(await params).filename);}
