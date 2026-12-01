import {getActivities} from '@/lib/localBulk118PublicReads';
export const runtime='nodejs';
export const GET=getActivities;

// BULK190 new write-method exports; preserve previous GET code.
import {createActivity} from '@/lib/localBulk190ActivityWrites';
export async function POST(req: Request){return createActivity(req as import('next/server').NextRequest);}
