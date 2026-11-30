import type {NextRequest} from 'next/server';
import {deleteSelectedSellerMail} from '@/lib/localBulk149SellerMailHistories';
export async function DELETE(req:NextRequest){return deleteSelectedSellerMail(req);}
