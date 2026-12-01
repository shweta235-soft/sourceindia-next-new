import type {NextRequest} from 'next/server';
import {bulk185DashboardPost} from '@/lib/localBulk185Dashboard';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function POST(req:NextRequest):Promise<Response>{return bulk185DashboardPost(req,'store-item-subcategory');}
