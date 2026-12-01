import type {NextRequest} from 'next/server';
import {bulk183ProfilePost} from '@/lib/localBulk183UsersProfile';
export const runtime='nodejs';
export async function POST(req:NextRequest){return bulk183ProfilePost(req);}
