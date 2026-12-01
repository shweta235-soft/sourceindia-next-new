import {bulk116ProductsList} from '@/lib/localBulk116Products';
export const runtime='nodejs';
export async function GET(req: Request){return bulk116ProductsList(req);}

// BULK189 Products POST; existing GET remains unchanged.
import {createProduct} from '@/lib/localBulk189ProductWrites';
export async function POST(req: Request){return createProduct(req as import('next/server').NextRequest);}
