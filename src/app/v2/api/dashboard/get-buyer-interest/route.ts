import type {NextRequest} from 'next/server';
import {bulk184DashboardRead} from '@/lib/localBulk184Dashboard';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest):Promise<Response>{return bulk184DashboardRead(req,'get-buyer-interest');}
