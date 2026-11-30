import type {NextRequest} from 'next/server';
import {bulk173RolesWrite} from '@/lib/localBulk173RolesWrites';
export const runtime='nodejs';
export function DELETE(req:NextRequest){return bulk173RolesWrite(req,'delete-selected');}
