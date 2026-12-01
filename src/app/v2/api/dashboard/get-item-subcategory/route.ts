import type {NextRequest} from 'next/server';
import {bulk185DashboardGet} from '@/lib/localBulk185Dashboard';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function GET(req:NextRequest):Promise<Response>{return bulk185DashboardGet(req,'get-item-subcategory');}
