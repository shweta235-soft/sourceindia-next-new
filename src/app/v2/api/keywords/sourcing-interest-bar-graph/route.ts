import type {NextRequest} from 'next/server';
import {get,write} from '@/lib/localBulk163Keywords';
export const runtime='nodejs';
export async function GET(r:NextRequest){return get(r,'sourcing-graph');}
