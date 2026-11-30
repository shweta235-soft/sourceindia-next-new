import type { NextRequest } from 'next/server';
import { bulkDelete } from '@/lib/localBulk157ItemCategory';
export const runtime='nodejs';
export async function DELETE(req:NextRequest){return bulkDelete(req);}
