import type {NextRequest} from 'next/server';
import {bulkDelete} from '@/lib/localBulk161ItemSubcategory';
export const runtime='nodejs';
export async function DELETE(r:NextRequest){return bulkDelete(r);}
