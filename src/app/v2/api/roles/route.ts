import {getList} from '@/lib/localBulk119PublicReads';
export const runtime='nodejs';
export function GET(){return getList('roles');}

// BULK173: write-only addition; native BULK119 GET above is preserved.
import type {NextRequest} from 'next/server';
import {bulk173RolesWrite} from '@/lib/localBulk173RolesWrites';
export function POST(req:NextRequest){return bulk173RolesWrite(req,'create');}
