import type {NextRequest} from 'next/server';
import {deleteSelectedItems} from '@/lib/localBulk159Items';
export const runtime='nodejs';
export async function DELETE(req:NextRequest){return deleteSelectedItems(req);}
