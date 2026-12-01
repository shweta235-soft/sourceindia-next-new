import {testimonialQaAsset} from '@/lib/localBulk177TestimonialsFiles';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{filename:string}>}){return testimonialQaAsset((await params).filename);}
