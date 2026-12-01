import type {NextRequest} from 'next/server';
import {bulk179Enquiries} from '@/lib/localBulk179Enquiries';
export const runtime='nodejs';
export async function GET(request:NextRequest){return bulk179Enquiries(request,'user-count');}
