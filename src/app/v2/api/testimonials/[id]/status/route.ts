import type {NextRequest} from 'next/server';
import {testimonialStatus} from '@/lib/localBulk177TestimonialsFiles';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){return testimonialStatus(req,(await params).id);}
