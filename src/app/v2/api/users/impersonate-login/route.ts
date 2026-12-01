import type {NextRequest} from 'next/server';
import {bulk183UsersPost} from '@/lib/localBulk183UsersCore';
export const runtime='nodejs';
export async function POST(req:NextRequest){return bulk183UsersPost(req,'impersonate-login');}
