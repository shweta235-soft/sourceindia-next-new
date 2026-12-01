import {getDetail} from '@/lib/localBulk119PublicReads';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){return getDetail('seo_pages',(await params).id);}

// BULK190 new write-method exports; preserve previous GET code.
import {updateSeo} from '@/lib/localBulk190SeoWrites';
import {deleteSeo} from '@/lib/localBulk190SeoWrites';
export async function PUT(req: Request,{params}:{params:Promise<{id:string}>}){return updateSeo(req as import('next/server').NextRequest,(await params).id);}
export async function DELETE(req: Request,{params}:{params:Promise<{id:string}>}){return deleteSeo(req as import('next/server').NextRequest,(await params).id);}
