import type {NextRequest} from 'next/server';
import {subAdminCounts} from '@/lib/localBulk150SubAdmin';
export const runtime='nodejs';
export async function GET(req:NextRequest){return subAdminCounts(req);}
