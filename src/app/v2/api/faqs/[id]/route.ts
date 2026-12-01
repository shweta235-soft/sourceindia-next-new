import {getDetail} from '@/lib/localBulk119PublicReads';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){return getDetail('faqs',(await params).id);}

// BULK189 FAQs PUT and DELETE; existing GET remains unchanged.
import {updateFaq,deleteFaq} from '@/lib/localBulk189FaqWrites';
export async function PUT(req: Request,{params}:{params:Promise<{id:string}>}){return updateFaq(req as import('next/server').NextRequest,(await params).id);}
export async function DELETE(req: Request,{params}:{params:Promise<{id:string}>}){return deleteFaq(req as import('next/server').NextRequest,(await params).id);}
