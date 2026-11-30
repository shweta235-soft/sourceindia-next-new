import type {NextRequest} from 'next/server';
import {listSubAdmin,createSubAdmin} from '@/lib/localBulk150SubAdmin';
export const runtime='nodejs';
export async function GET(req:NextRequest){return listSubAdmin(req);}
export async function POST(req:NextRequest){return createSubAdmin(req);}
