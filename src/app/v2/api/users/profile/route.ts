import type {NextRequest} from 'next/server';
import {bulk183ProfileGet} from '@/lib/localBulk183UsersProfile';
export const runtime='nodejs';
export async function GET(req:NextRequest){return bulk183ProfileGet(req);}
