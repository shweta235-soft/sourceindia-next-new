import type {NextRequest} from 'next/server';
import {bulk184UserPost} from '@/lib/localBulk184Users';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(req:NextRequest):Promise<Response>{return bulk184UserPost(req,'verify-forgot-otp');}
