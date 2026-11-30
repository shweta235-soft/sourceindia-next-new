import type {NextRequest} from 'next/server';
import {deleteRegistration} from '@/lib/localBulk147Registrations';
type Context={params:Promise<{id:string}>};
export async function DELETE(req:NextRequest,{params}:Context){return deleteRegistration(req,(await params).id);}
