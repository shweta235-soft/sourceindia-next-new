import type {NextRequest} from 'next/server';
import {bulk168Write} from '@/lib/localBulk168Buyers';
export const runtime='nodejs';
export async function DELETE(req:NextRequest){return bulk168Write(req,'delete-selected');}
