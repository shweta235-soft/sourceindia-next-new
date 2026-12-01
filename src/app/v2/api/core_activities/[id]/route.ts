import {getCoreActivityById} from '@/lib/localBulk118PublicReads';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){return getCoreActivityById((await params).id);}

// BULK191: append missing mutation exports without changing existing GET.
import {updateCore} from '@/lib/localBulk191CoreActivityWrites';
export async function PUT(req:Request,{params}:{params:Promise<{id:string}>}){return updateCore(req as import('next/server').NextRequest,(await params).id);}
import {deleteCore} from '@/lib/localBulk191CoreActivityWrites';
export async function DELETE(req:Request,{params}:{params:Promise<{id:string}>}){return deleteCore(req as import('next/server').NextRequest,(await params).id);}
