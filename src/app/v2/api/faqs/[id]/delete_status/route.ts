import {faqStatus} from '@/lib/localBulk190FaqWrites';
export async function PATCH(req: Request,{params}:{params:Promise<{id:string}>}){return faqStatus(req as import('next/server').NextRequest,(await params).id,'is_delete');}
