import type {NextRequest} from 'next/server';
import {bulk200KeywordsAll} from '@/lib/localBulk200Keywords';
export const runtime='nodejs';
export async function GET(req:NextRequest){return bulk200KeywordsAll(req);}
