import {getDetail} from '@/lib/localBulk119PublicReads';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){return getDetail('testimonials',(await params).id);}

import {testimonialUpdate,testimonialDelete} from '@/lib/localBulk177TestimonialsFiles';
export async function PUT(req:import('next/server').NextRequest,{params}:{params:Promise<{id:string}>}){return testimonialUpdate(req,(await params).id);}
export async function DELETE(req:import('next/server').NextRequest,{params}:{params:Promise<{id:string}>}){return testimonialDelete(req,(await params).id);}
