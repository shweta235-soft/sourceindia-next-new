import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { authorizedAdminFaq } from '@/lib/localAdminFaqAuth';

/** Explicit admin session or private server-to-server bearer token only. */
export function newsletterHistoryReadDenied(req: NextRequest): Response | null {
  if (authorizedAdminFaq(req)) return null;

  // Admin browser cookies are set to Path=/admin and usually do NOT accompany
  // direct /v2/api/* requests. A private token is for server-to-server use only.
  const secret = (process.env.SOURCEINDIA_NEWSLETTER_HISTORY_READ_TOKEN ?? '').trim();
  const header = req.headers.get('authorization') ?? '';
  const submitted = header.startsWith('Bearer ') ? header.slice(7) : '';
  const expected = Buffer.from(secret, 'utf8');
  const actual = Buffer.from(submitted, 'utf8');
  if (expected.length >= 32 && expected.length <= 256 &&
      actual.length === expected.length &&
      timingSafeEqual(actual, expected)) {
    return null;
  }

  return Response.json({ message: 'Admin authorization required' }, {
    status: 401,
    headers: {
      'Cache-Control': 'private, no-store',
      Vary: 'Cookie, Authorization',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
