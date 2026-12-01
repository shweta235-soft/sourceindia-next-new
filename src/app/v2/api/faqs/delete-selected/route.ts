import type {NextRequest} from 'next/server';
import {deleteSelectedFaq} from '@/lib/localBulk189FaqWrites';
export const runtime='nodejs';
export async function DELETE(req:NextRequest){return deleteSelectedFaq(req);}
