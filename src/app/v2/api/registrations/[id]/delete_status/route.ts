import type {NextRequest} from 'next/server';
import {registrationDeleteStatus} from '@/lib/localBulk147Registrations';
type Context={params:Promise<{id:string}>};
export async function PATCH(req:NextRequest,{params}:Context){return registrationDeleteStatus(req,(await params).id);}
