import type {NextRequest} from 'next/server';
import {bulk170SellerGet} from '@/lib/localBulk170Sellers';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk170SellerGet(req,'detail',(await params).id);}

import {bulk171SellerWrite} from '@/lib/localBulk171Sellers';
export async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk171SellerWrite(req,'update',(await params).id);}
export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk171SellerWrite(req,'delete',(await params).id);}
