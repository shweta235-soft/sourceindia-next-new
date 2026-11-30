import {newsletterHistoriesServerSide} from '@/lib/localBulk146NewsletterHistories';
import type {NextRequest} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function GET(req:NextRequest){return newsletterHistoriesServerSide(req);}
