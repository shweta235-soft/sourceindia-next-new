import {getCoreActivities} from '@/lib/localBulk118PublicReads';
export const runtime='nodejs';
export const GET=getCoreActivities;

// BULK191: append missing mutation exports without changing existing GET.
import {createCore} from '@/lib/localBulk191CoreActivityWrites';
export async function POST(req:Request){return createCore(req as import('next/server').NextRequest);}
