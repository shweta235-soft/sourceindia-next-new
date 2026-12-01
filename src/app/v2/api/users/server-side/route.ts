import type {NextRequest} from 'next/server';
import {bulk182Users} from '@/lib/localBulk182Users';
export const runtime='nodejs';
export async function GET(req:NextRequest){return bulk182Users(req,'server-side');}
