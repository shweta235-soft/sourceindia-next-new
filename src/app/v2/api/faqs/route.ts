import {getList} from '@/lib/localBulk119PublicReads';
export const runtime='nodejs';
export function GET(){return getList('faqs');}

// BULK189 FAQs POST; existing GET remains unchanged.
import {createFaq} from '@/lib/localBulk189FaqWrites';
export async function POST(req: Request){return createFaq(req as import('next/server').NextRequest);}
