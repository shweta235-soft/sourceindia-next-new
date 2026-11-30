import type {NextRequest} from 'next/server';
import {get,write} from '@/lib/localBulk163Keywords';
export const runtime='nodejs';
export async function DELETE(r:NextRequest){return write(r,'bulk-delete');}
