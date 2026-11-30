import type {NextRequest} from 'next/server';
import {bulk168Read} from '@/lib/localBulk168Buyers';
export const runtime='nodejs';
export async function GET(req:NextRequest){return bulk168Read(req,'get-buyer-sourcing-interests');}
