import type {NextRequest} from 'next/server';
import {keywordSync} from '@/lib/localBulk188Products';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 return keywordSync(req);
}
