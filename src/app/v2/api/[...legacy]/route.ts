/**
 * Legacy Express URLs not yet converted into dedicated Next.js handlers.
 * Specific existing v2 routes take precedence over this catch-all route.
 * This compatibility layer is intentionally opt-in for dangerous operations.
 */
import { legacyExpressBridgeRequest } from '@/lib/localLegacyExpressBridge';
/* BULK225_LEGACY_DEFAULT_DENY: this route is disabled by default, even in development. */
const defaultDeny = (request: Request): Response | Promise<Response> => {
  if (process.env.SOURCEINDIA_LEGACY_BRIDGE_ENABLED !== '1') {
    return Response.json({ success: false, message: 'Legacy compatibility is disabled by default.' }, {
      status: 404, headers: { 'Cache-Control': 'no-store', 'X-SourceIndia-Legacy-Bridge': 'disabled' },
    });
  }
  return legacyExpressBridgeRequest(request);
};
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const GET = defaultDeny;
export const HEAD = defaultDeny;
export const OPTIONS = defaultDeny;
export const POST = defaultDeny;
export const PUT = defaultDeny;
export const PATCH = defaultDeny;
export const DELETE = defaultDeny;
