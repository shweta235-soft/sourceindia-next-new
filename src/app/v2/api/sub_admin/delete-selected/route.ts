import type {NextRequest} from 'next/server';
import {deleteSelectedSubAdmin} from '@/lib/localBulk150SubAdmin';
export const runtime='nodejs';
export async function DELETE(req:NextRequest){return deleteSelectedSubAdmin(req);}
