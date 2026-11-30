import {getDetail} from '@/lib/localBulk119PublicReads';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){return getDetail('roles',(await params).id);}

// BULK173: write-only addition; native BULK119 GET above is preserved.
import type {NextRequest} from 'next/server';
import {bulk173RolesWrite} from '@/lib/localBulk173RolesWrites';
export async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk173RolesWrite(req,'update',(await params).id);}
export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk173RolesWrite(req,'delete',(await params).id);}
