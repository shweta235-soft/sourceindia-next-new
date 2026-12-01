import type {NextRequest} from 'next/server';
import {bulk180Read} from '@/lib/localBulk180EnquiriesReads';
export const runtime='nodejs';
export async function GET(request:NextRequest){return bulk180Read(request,'shortlisted');}
