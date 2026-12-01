import {getActivityById} from '@/lib/localBulk118PublicReads';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){return getActivityById((await params).id);}

// BULK190 new write-method exports; preserve previous GET code.
import {updateActivity} from '@/lib/localBulk190ActivityWrites';
import {deleteActivity} from '@/lib/localBulk190ActivityWrites';
export async function PUT(req: Request,{params}:{params:Promise<{id:string}>}){return updateActivity(req as import('next/server').NextRequest,(await params).id);}
export async function DELETE(req: Request,{params}:{params:Promise<{id:string}>}){return deleteActivity(req as import('next/server').NextRequest,(await params).id);}
