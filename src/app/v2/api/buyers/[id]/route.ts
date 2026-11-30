import type {NextRequest} from 'next/server';
import {bulk168Read} from '@/lib/localBulk168Buyers';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk168Read(req,'detail',(await params).id);}

import {bulk169UpdateBuyer,bulk169DeleteBuyer} from '@/lib/localBulk169BuyersWrites';
export async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk169UpdateBuyer(req,(await params).id);}
export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk169DeleteBuyer(req,(await params).id);}
