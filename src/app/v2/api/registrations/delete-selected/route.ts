import type {NextRequest} from 'next/server';
import {deleteSelectedRegistrations} from '@/lib/localBulk147Registrations';
export async function DELETE(req:NextRequest){return deleteSelectedRegistrations(req);}
