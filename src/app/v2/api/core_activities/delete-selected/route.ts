export const runtime='nodejs';
import {deleteSelectedCore} from '@/lib/localBulk191CoreActivityWrites';
export async function DELETE(req:Request){return deleteSelectedCore(req as import('next/server').NextRequest);}
