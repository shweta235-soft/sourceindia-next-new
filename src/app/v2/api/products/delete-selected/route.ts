import type {NextRequest} from 'next/server';
import {bulkDelete} from '@/lib/localBulk188Products';
export const runtime='nodejs';
export async function DELETE(req:NextRequest){
 return bulkDelete(req);
}
