import type {NextRequest} from 'next/server';
import {bulk180Write} from '@/lib/localBulk180EnquiriesWrites';
export const runtime='nodejs';
export async function DELETE(request:NextRequest){return bulk180Write(request,'delete-selected');}
