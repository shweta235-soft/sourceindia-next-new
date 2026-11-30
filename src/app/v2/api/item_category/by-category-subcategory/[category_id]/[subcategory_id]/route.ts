import type { NextRequest } from 'next/server';
import { byHierarchy } from '@/lib/localBulk157ItemCategory';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{category_id:string;subcategory_id:string}>}){const p=await params;return byHierarchy(p.category_id,p.subcategory_id,false);}
