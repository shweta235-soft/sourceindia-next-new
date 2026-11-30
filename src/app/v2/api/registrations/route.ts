import type {NextRequest} from 'next/server';
import {listRegistrations} from '@/lib/localBulk147Registrations';
export async function GET(_req:NextRequest){return listRegistrations();}
