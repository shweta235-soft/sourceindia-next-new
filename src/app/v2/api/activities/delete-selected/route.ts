import {deleteSelectedActivity} from '@/lib/localBulk190ActivityWrites';
export async function DELETE(req: Request){return deleteSelectedActivity(req as import('next/server').NextRequest);}
