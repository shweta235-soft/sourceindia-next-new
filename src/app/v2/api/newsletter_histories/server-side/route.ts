import {newsletterHistoriesServerSide} from '@/lib/localBulk146NewsletterHistories';
import type {NextRequest} from 'next/server';
import {newsletterHistoryReadDenied} from '@/lib/localBulk194NewsletterReadAccess';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function GET(req:NextRequest){const denied=newsletterHistoryReadDenied(req);if(denied)return denied;return newsletterHistoriesServerSide(req);}
