import type {NextRequest} from 'next/server';
import {getPluralMembershipPlans} from '@/lib/localBulk198MembershipPlural';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function GET(req:NextRequest){return getPluralMembershipPlans(req);}
