import type {NextRequest} from 'next/server';
import {userActivityServerSide} from '@/lib/localBulk148UserActivity';
export async function GET(req:NextRequest){return userActivityServerSide(req);}
