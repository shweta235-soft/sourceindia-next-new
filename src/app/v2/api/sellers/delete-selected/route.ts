import type {NextRequest} from 'next/server';
import {bulk170SellerWrite} from '@/lib/localBulk170Sellers';
export const runtime='nodejs';
export async function DELETE(req:NextRequest){return bulk170SellerWrite(req,'delete-selected');}
