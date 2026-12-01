import {getList} from '@/lib/localBulk119PublicReads';
export const runtime='nodejs';
export function GET(){return getList('seo_pages');}

// BULK190 new write-method exports; preserve previous GET code.
import {createSeo} from '@/lib/localBulk190SeoWrites';
export async function POST(req: Request){return createSeo(req as import('next/server').NextRequest);}
