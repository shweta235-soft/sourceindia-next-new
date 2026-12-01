import {filesDetail} from '@/lib/localBulk177TestimonialsFiles';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){return filesDetail((await params).id);}
