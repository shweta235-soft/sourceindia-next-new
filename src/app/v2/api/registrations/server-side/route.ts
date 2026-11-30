import type {NextRequest} from 'next/server';
import {registrationsServerSide} from '@/lib/localBulk147Registrations';
export async function GET(req:NextRequest){return registrationsServerSide(req);}
