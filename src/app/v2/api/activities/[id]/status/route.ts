import {activityStatus} from '@/lib/localBulk190ActivityWrites';
export async function PATCH(req: Request,{params}:{params:Promise<{id:string}>}){return activityStatus(req as import('next/server').NextRequest,(await params).id);}
